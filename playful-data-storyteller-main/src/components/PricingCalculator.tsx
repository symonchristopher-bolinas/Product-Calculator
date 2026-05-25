import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Calculator, History as HistoryIcon, Package, LogOut, Shield, Pencil, Check, X, Sparkles } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Material = {
  id: string;
  name: string;
  price: number;
  capital: number;
  quantity: number;
};

type LineItem = { id: string; materialId: string; quantity: string };

type HistoryEntry = {
  id: string;
  created_at: string;
  product_name: string;
  retail_price: number;
  materials_used: string;
};

const peso = (n: number) =>
  `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const uid = () => Math.random().toString(36).slice(2, 10);

type Confirm = {
  title: string;
  description?: string;
  confirmText?: string;
  onConfirm: () => void | Promise<void>;
};

export function PricingCalculator({ userId, email }: { userId: string; email: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [confirm, setConfirm] = useState<Confirm | null>(null);
  type View = "calc" | "mats" | "hist" | "admin";
  const [view, setView] = useState<View>("calc");

  const materialsQ = useQuery({
    queryKey: ["materials", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("materials")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Material[];
    },
  });

  const historyQ = useQuery({
    queryKey: ["history", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pricing_history")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as HistoryEntry[];
    },
  });

  const roleQ = useQuery({
    queryKey: ["is-admin", userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();
      return !!data;
    },
  });
  const isAdmin = !!roleQ.data;

  const allowedQ = useQuery({
    queryKey: ["allowed_emails"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("allowed_emails")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as { id: string; email: string; created_at: string }[];
    },
    enabled: isAdmin,
  });

  const [newEmail, setNewEmail] = useState("");
  const addAllowedEmail = async () => {
    const e = newEmail.trim().toLowerCase();
    if (!e) return;
    const { error } = await supabase.from("allowed_emails").insert({ email: e });
    if (error) return toast.error(error.message);
    setNewEmail("");
    toast.success("Access granted");
    qc.invalidateQueries({ queryKey: ["allowed_emails"] });
  };
  const removeAllowedEmail = async (id: string) => {
    const { error } = await supabase.from("allowed_emails").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["allowed_emails"] });
  };

  const materials = materialsQ.data ?? [];
  const history = historyQ.data ?? [];

  const [productName, setProductName] = useState("");
  const [items, setItems] = useState<LineItem[]>([{ id: uid(), materialId: "", quantity: "" }]);
  const [inkPctStr, setInkPctStr] = useState("");
  const [elecPctStr, setElecPctStr] = useState("");
  const [laborPctStr, setLaborPctStr] = useState("");
  const [markupPctStr, setMarkupPctStr] = useState("");
  const [productQtyStr, setProductQtyStr] = useState("");
  const num = (s: string, fallback: number) => {
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : fallback;
  };
  const inkPct = num(inkPctStr, 0);
  const elecPct = num(elecPctStr, 0);
  const laborPct = num(laborPctStr, 0);
  const markupPct = num(markupPctStr, 0);
  const productQty = Math.max(1, num(productQtyStr, 1));

  const findMat = (id: string) => materials.find((m) => m.id === id);

  const lines = items.map((it) => {
    const m = findMat(it.materialId);
    const q = num(it.quantity, 1);
    const price = Number(m?.price ?? 0) * q;
    const capital = Number(m?.capital ?? 0) * q;
    return { ...it, mat: m, qty: q, price, capital, profit: price - capital };
  });

  const totals = useMemo(() => {
    const materialsCost = lines.reduce((s, l) => s + l.price, 0);
    const ink = (materialsCost * inkPct) / 100;
    const elec = (materialsCost * elecPct) / 100;
    const labor = (materialsCost * laborPct) / 100;
    const subtotal = materialsCost + ink + elec + labor;
    const markup = (subtotal * markupPct) / 100;
    const unit = subtotal + markup;
    const retail = unit * productQty;
    return { materialsCost, ink, elec, labor, subtotal, markup, unit, retail };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(lines), inkPct, elecPct, laborPct, markupPct, productQty]);

  const addLine = () => setItems((x) => [...x, { id: uid(), materialId: "", quantity: "" }]);
  const removeLine = (id: string) => setItems((x) => x.filter((i) => i.id !== id));

  const saveToHistory = async () => {
    const used = lines
      .filter((l) => l.mat)
      .map((l) => `${l.mat!.name} x${l.qty}`)
      .join(", ");
    if (!productName || !used) return;
    const { error } = await supabase.from("pricing_history").insert({
      user_id: userId,
      product_name: productName,
      retail_price: totals.retail,
      materials_used: used,
    });
    if (error) return toast.error(error.message);
    toast.success("Saved to history");
    setProductName("");
    setItems([{ id: uid(), materialId: "", quantity: "" }]);
    qc.invalidateQueries({ queryKey: ["history", userId] });
  };

  // Materials CRUD
  const [newMat, setNewMat] = useState({ name: "", price: "", capital: "", quantity: "" });
  const addMaterial = async () => {
    if (!newMat.name.trim()) return;
    const payload = {
      name: newMat.name.trim(),
      price: parseFloat(newMat.price) || 0,
      capital: parseFloat(newMat.capital) || 0,
      quantity: parseFloat(newMat.quantity) || 0,
      user_id: userId,
    };
    const { error } = await supabase.from("materials").insert(payload);
    if (error) return toast.error(error.message);
    setNewMat({ name: "", price: "", capital: "", quantity: "" });
    qc.invalidateQueries({ queryKey: ["materials", userId] });
  };
  const updateMaterial = async (id: string, patch: Partial<Material>) => {
    const { error } = await supabase.from("materials").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["materials", userId] });
  };
  const deleteMaterial = async (id: string) => {
    const { error } = await supabase.from("materials").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["materials", userId] });
  };

  const signOut = () =>
    setConfirm({
      title: "Sign out?",
      description: "You'll need to sign in again to access your data.",
      confirmText: "Sign out",
      onConfirm: async () => {
        await supabase.auth.signOut();
        navigate({ to: "/login" });
      },
    });

  const confirmDeleteMaterial = (m: Material) =>
    setConfirm({
      title: `Delete "${m.name}"?`,
      description: "This material will be permanently removed.",
      confirmText: "Delete",
      onConfirm: async () => { await deleteMaterial(m.id); },
    });

  const confirmRemoveAllowed = (a: { id: string; email: string }) =>
    setConfirm({
      title: `Revoke access for ${a.email}?`,
      description: "They won't be able to sign in anymore.",
      confirmText: "Revoke",
      onConfirm: async () => { await removeAllowedEmail(a.id); },
    });

  const confirmSaveHistory = () => {
    const used = lines
      .filter((l) => l.mat)
      .map((l) => `${l.mat!.name} x${l.qty}`)
      .join(", ");
    if (!productName || !used) return;
    setConfirm({
      title: "Save calculation to history?",
      description: `${productName} — ${peso(totals.retail)}`,
      confirmText: "Save",
      onConfirm: async () => { await saveToHistory(); },
    });
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <Sidebar collapsible="icon">
          <SidebarHeader className="border-b border-sidebar-border">
            <div className="flex items-center gap-3 px-2 py-3">
              <div
                className="size-10 rounded-xl grid place-items-center shrink-0"
                style={{ background: "var(--gradient-gold)", boxShadow: "var(--shadow-gold)" }}
              >
                <Calculator className="size-5 text-sidebar-primary-foreground" />
              </div>
              <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                <div className="font-display font-semibold text-sidebar-foreground leading-tight">
                  Product Pricing
                </div>
                <div className="text-[11px] text-sidebar-foreground/60 truncate">{email}</div>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Workspace</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {([
                    { v: "calc", label: "Calculator", icon: Calculator },
                    { v: "mats", label: "Materials", icon: Package },
                    { v: "hist", label: "History", icon: HistoryIcon },
                  ] as { v: View; label: string; icon: typeof Calculator }[]).map((n) => (
                    <SidebarMenuItem key={n.v}>
                      <SidebarMenuButton
                        isActive={view === n.v}
                        onClick={() => setView(n.v)}
                        tooltip={n.label}
                      >
                        <n.icon className="size-4" />
                        <span>{n.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            {isAdmin && (
              <SidebarGroup>
                <SidebarGroupLabel>Admin</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        isActive={view === "admin"}
                        onClick={() => setView("admin")}
                        tooltip="Access"
                      >
                        <Shield className="size-4" />
                        <span>Access</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </SidebarContent>
          <SidebarFooter className="border-t border-sidebar-border">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={signOut} tooltip="Sign out">
                  <LogOut className="size-4" />
                  <span>Sign out</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset>
          <header className="sticky top-0 z-10 h-14 flex items-center gap-3 border-b border-border bg-background/80 backdrop-blur px-4">
            <SidebarTrigger />
            <div className="flex-1 min-w-0">
              <h1 className="font-display text-base font-semibold tracking-tight truncate">
                {view === "calc" && "Calculator"}
                {view === "mats" && "Materials"}
                {view === "hist" && "History"}
                {view === "admin" && "Access control"}
              </h1>
            </div>
            {isAdmin && (
              <Badge variant="outline" className="border-accent/40 text-accent-foreground bg-accent/10 gap-1">
                <Sparkles className="size-3" /> Admin
              </Badge>
            )}
          </header>

          <main className="p-4 md:p-8 max-w-6xl w-full mx-auto">

          {view === "calc" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              <Card className="p-6 border-border/60 shadow-sm">
                <Label htmlFor="pn">Product name</Label>
                <Input
                  id="pn"
                  className="mt-1.5"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g. REF MAGNET 1mm"
                />
              </Card>

              <Card className="p-6 border-border/60 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display font-semibold">Materials</h2>
                  <Button size="sm" variant="outline" onClick={addLine}>
                    <Plus className="size-4 mr-1" />Add
                  </Button>
                </div>
                {materials.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No materials yet. Add some in the Materials tab.
                  </p>
                )}
                <div className="space-y-2">
                  {lines.map((l) => (
                    <div key={l.id} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-6">
                        <Select
                          value={l.materialId}
                          onValueChange={(v) =>
                            setItems((x) => x.map((i) => (i.id === l.id ? { ...i, materialId: v } : i)))
                          }
                        >
                          <SelectTrigger><SelectValue placeholder="Select material" /></SelectTrigger>
                          <SelectContent>
                            {materials.map((m) => (
                              <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        step="0.5"
                        placeholder="1"
                        className="col-span-2"
                        value={l.quantity}
                        onChange={(e) =>
                          setItems((x) =>
                            x.map((i) => (i.id === l.id ? { ...i, quantity: e.target.value } : i)),
                          )
                        }
                      />
                      <div className="col-span-3 text-right text-sm tabular-nums">
                        <div className="font-medium">{peso(l.price)}</div>
                        <div className="text-xs text-muted-foreground">profit {peso(l.profit)}</div>
                      </div>
                      <Button size="icon" variant="ghost" onClick={() => removeLine(l.id)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6 border-border/60 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Ink %", v: inkPctStr, set: setInkPctStr, ph: "0" },
                  { label: "Electricity %", v: elecPctStr, set: setElecPctStr, ph: "0" },
                  { label: "Labor %", v: laborPctStr, set: setLaborPctStr, ph: "0" },
                  { label: "Markup %", v: markupPctStr, set: setMarkupPctStr, ph: "0" },
                ].map((f) => (
                  <div key={f.label}>
                    <Label>{f.label}</Label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      placeholder={f.ph}
                      className="mt-1.5"
                      value={f.v}
                      onChange={(e) => f.set(e.target.value)}
                    />
                  </div>
                ))}
                <div className="col-span-2 md:col-span-4">
                  <Label>Product quantity</Label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    placeholder="1"
                    className="mt-1.5"
                    value={productQtyStr}
                    onChange={(e) => setProductQtyStr(e.target.value)}
                  />
                </div>
              </Card>
            </div>

            <Card
              className="p-6 h-fit lg:sticky lg:top-20 border-border/60 overflow-hidden relative"
              style={{ boxShadow: "var(--shadow-elegant)" }}
            >
              <h2 className="font-display font-semibold mb-3">Summary</h2>
              <dl className="space-y-1.5 text-sm tabular-nums">
                <Row k="Materials" v={peso(totals.materialsCost)} />
                <Row k={`Ink (${inkPct}%)`} v={peso(totals.ink)} />
                <Row k={`Electricity (${elecPct}%)`} v={peso(totals.elec)} />
                <Row k={`Labor (${laborPct}%)`} v={peso(totals.labor)} />
                <div className="border-t border-border my-2" />
                <Row k="Subtotal" v={peso(totals.subtotal)} />
                <Row k={`Markup (${markupPct}%)`} v={peso(totals.markup)} />
                <Row k="Unit price" v={peso(totals.unit)} />
                <Row k={`× ${productQty} units`} v="" muted />
              </dl>
              <div
                className="mt-5 rounded-2xl p-5 text-primary-foreground relative overflow-hidden"
                style={{ background: "var(--gradient-hero)", boxShadow: "var(--shadow-elegant)" }}
              >
                <div className="absolute -right-8 -top-8 size-32 rounded-full opacity-25" style={{ background: "var(--gradient-gold)" }} />
                <div className="relative">
                  <div className="text-[11px] uppercase tracking-[0.18em] opacity-80">Retail price</div>
                  <div className="font-display text-3xl font-bold tabular-nums mt-1">{peso(totals.retail)}</div>
                </div>
              </div>
              <Button
                className="w-full mt-4 font-medium"
                onClick={confirmSaveHistory}
                disabled={!productName}
              >
                Save to history
              </Button>
            </Card>
          </div>
          )}

          {view === "mats" && (
          <div className="space-y-6">
            <Card className="p-6 border-border/60 shadow-sm">
              <h2 className="font-display font-semibold mb-3">Add material</h2>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div className="md:col-span-2">
                  <Label className="text-xs">Name</Label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. Magnet Sheet A5"
                    value={newMat.name}
                    onChange={(e) => setNewMat({ ...newMat, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Price</Label>
                  <Input
                    className="mt-1"
                    type="number"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={newMat.price}
                    onChange={(e) => setNewMat({ ...newMat, price: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Capital</Label>
                  <Input
                    className="mt-1"
                    type="number"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={newMat.capital}
                    onChange={(e) => setNewMat({ ...newMat, capital: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Qty</Label>
                  <Input
                    className="mt-1"
                    type="number"
                    inputMode="decimal"
                    placeholder="0"
                    value={newMat.quantity}
                    onChange={(e) => setNewMat({ ...newMat, quantity: e.target.value })}
                  />
                </div>
              </div>
              <Button className="mt-3" onClick={addMaterial}>
                <Plus className="size-4 mr-1" />Add material
              </Button>
            </Card>

            <Card className="p-6 border-border/60 shadow-sm">
              {materials.length === 0 ? (
                <p className="text-sm text-muted-foreground">No materials yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Material</TableHead>
                      <TableHead className="w-32">Price</TableHead>
                      <TableHead className="w-32">Capital</TableHead>
                      <TableHead className="w-28">Qty</TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {materials.map((m) => (
                      <MaterialRow
                        key={m.id}
                        m={m}
                        onUpdate={updateMaterial}
                        onDelete={() => confirmDeleteMaterial(m)}
                      />
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </div>
          )}

          {view === "hist" && (
            <Card className="p-6 border-border/60 shadow-sm">
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">No saved calculations yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Retail</TableHead>
                      <TableHead>Materials</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(h.created_at).toLocaleString()}
                        </TableCell>
                        <TableCell className="font-medium">{h.product_name}</TableCell>
                        <TableCell className="tabular-nums font-medium">{peso(Number(h.retail_price))}</TableCell>
                        <TableCell className="text-sm">{h.materials_used}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          )}

          {isAdmin && view === "admin" && (
            <div className="space-y-6">
              <Card className="p-6 border-border/60 shadow-sm">
                <h2 className="font-display font-semibold mb-1">Grant access</h2>
                <p className="text-xs text-muted-foreground mb-3">
                  Add an email address that's allowed to sign in to this app.
                </p>
                <div className="flex gap-2">
                  <Input
                    type="email"
                    placeholder="user@example.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                  <Button onClick={addAllowedEmail}>
                    <Plus className="size-4 mr-1" />Add
                  </Button>
                </div>
              </Card>
              <Card className="p-6 border-border/60 shadow-sm">
                <h2 className="font-display font-semibold mb-3">Allowed emails</h2>
                {(allowedQ.data ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No emails yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Added</TableHead>
                        <TableHead className="w-12" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(allowedQ.data ?? []).map((a) => (
                        <TableRow key={a.id}>
                          <TableCell className="font-medium">{a.email}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(a.created_at).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => confirmRemoveAllowed(a)}
                              disabled={a.email === email}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </div>
          )}
          </main>
        </SidebarInset>
      </div>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            {confirm?.description && (
              <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                const c = confirm;
                setConfirm(null);
                if (c) await c.onConfirm();
              }}
            >
              {confirm?.confirmText ?? "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  );
}

function MaterialRow({
  m,
  onUpdate,
  onDelete,
}: {
  m: Material;
  onUpdate: (id: string, p: Partial<Material>) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [capital, setCapital] = useState("");
  const [quantity, setQuantity] = useState("");
  useEffect(() => {
    if (!editing) {
      setName("");
      setPrice("");
      setCapital("");
      setQuantity("");
    }
  }, [editing, m]);

  const save = () => {
    const patch: Partial<Material> = {};
    if (name.trim() && name.trim() !== m.name) patch.name = name.trim();
    const p = parseFloat(price);
    if (price !== "" && Number.isFinite(p) && p !== Number(m.price)) patch.price = p;
    const c = parseFloat(capital);
    if (capital !== "" && Number.isFinite(c) && c !== Number(m.capital)) patch.capital = c;
    const q = parseFloat(quantity);
    if (quantity !== "" && Number.isFinite(q) && q !== Number(m.quantity)) patch.quantity = q;
    if (Object.keys(patch).length) onUpdate(m.id, patch);
    setEditing(false);
  };
  const cancel = () => setEditing(false);

  if (!editing) {
    return (
      <TableRow>
        <TableCell className="font-medium">{m.name}</TableCell>
        <TableCell className="tabular-nums">{peso(Number(m.price))}</TableCell>
        <TableCell className="tabular-nums">{peso(Number(m.capital))}</TableCell>
        <TableCell className="tabular-nums">{Number(m.quantity)}</TableCell>
        <TableCell>
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
            </Button>
            <Button size="icon" variant="ghost" onClick={onDelete}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow>
      <TableCell>
        <Input
          value={name}
          placeholder={m.name}
          onChange={(e) => setName(e.target.value)}
        />
      </TableCell>
      <TableCell>
        <Input
          type="number"
          inputMode="decimal"
          placeholder={String(Number(m.price))}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </TableCell>
      <TableCell>
        <Input
          type="number"
          inputMode="decimal"
          placeholder={String(Number(m.capital))}
          value={capital}
          onChange={(e) => setCapital(e.target.value)}
        />
      </TableCell>
      <TableCell>
        <Input
          type="number"
          inputMode="decimal"
          placeholder={String(Number(m.quantity))}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />
      </TableCell>
      <TableCell>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" onClick={save}>
            <Check className="size-4" />
          </Button>
          <Button size="icon" variant="ghost" onClick={cancel}>
            <X className="size-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

function Row({ k, v, muted }: { k: string; v: string; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${muted ? "text-muted-foreground" : ""}`}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}