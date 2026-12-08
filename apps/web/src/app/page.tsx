'use client';

import { useEffect, useState } from "react";
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip, Divider, Drawer,
  IconButton, LinearProgress, List, ListItemButton, ListItemIcon, ListItemText,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, Toolbar, Typography
} from "@mui/material";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import KeyRoundedIcon from "@mui/icons-material/KeyRounded";
import WebhookRoundedIcon from "@mui/icons-material/WebhookRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowOutwardRoundedIcon from "@mui/icons-material/ArrowOutwardRounded";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";

type Tx = { id: string; description: string; customer: string; amount: number; status: string; createdAt: string };
const nav = [
  { label: "Overview", icon: <DashboardRoundedIcon />, selected: true },
  { label: "Transactions", icon: <ReceiptLongRoundedIcon /> },
  { label: "API keys", icon: <KeyRoundedIcon /> },
  { label: "Webhooks", icon: <WebhookRoundedIcon /> },
  { label: "Settings", icon: <SettingsRoundedIcon /> }
];
const money = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export default function Home() {
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

  async function load() {
    try {
      const res = await fetch(`${api}/v1/transactions`, { cache: "no-store" });
      if (!res.ok) throw new Error("API unavailable");
      const data = await res.json();
      setTransactions(data.data ?? []);
      setNotice("");
    } catch {
      setNotice("Sandbox API belum tersambung. Jalankan apps/api di port 4000 untuk memuat data transaksi.");
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function createDemo() {
    try {
      const res = await fetch(`${api}/v1/payments`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: 125000, currency: "IDR", description: "Demo order #PAY-1024", customer: { name: "Demo Customer", email: "demo@example.com" } })
      });
      if (!res.ok) throw new Error("Could not create transaction");
      await load();
      setNotice("Transaksi sandbox berhasil dibuat. Tidak ada uang sungguhan yang diproses.");
    } catch { setNotice("Gagal membuat transaksi. Pastikan sandbox API sedang berjalan."); }
  }

  const successful = transactions.filter(t => t.status === "success").length;
  const pending = transactions.filter(t => t.status === "pending").length;
  const total = transactions.filter(t => t.status === "success").reduce((sum, t) => sum + t.amount, 0);

  const sidebar = (
    <Box sx={{ width: 252, p: 2, height: "100%", display: "flex", flexDirection: "column" }}>
      <Stack direction="row" alignItems="center" spacing={1.3} sx={{ px: 1, py: 1.5, mb: 2 }}>
        <Avatar sx={{ bgcolor: "primary.main", width: 38, height: 38, fontWeight: 800 }}>P</Avatar>
        <Box><Typography fontWeight={800} letterSpacing={".04em"}>PAYNEX</Typography><Typography variant="caption" color="text.secondary">Sandbox workspace</Typography></Box>
      </Stack>
      <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, mb: 1 }}>WORKSPACE</Typography>
      <List disablePadding>{nav.map((item) => <ListItemButton key={item.label} selected={item.selected} sx={{ borderRadius: 3, mb: .5, py: 1 }}>
        <ListItemIcon sx={{ minWidth: 38, color: item.selected ? "primary.main" : "text.secondary" }}>{item.icon}</ListItemIcon>
        <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 14, fontWeight: item.selected ? 700 : 500 }} />
      </ListItemButton>)}</List>
      <Box sx={{ mt: "auto", p: 1.5, bgcolor: "#F0F2F8", borderRadius: 3 }}>
        <Chip size="small" color="success" label="Sandbox mode" sx={{ mb: 1 }} />
        <Typography variant="body2" fontWeight={650}>Test environment</Typography>
        <Typography variant="caption" color="text.secondary">Transactions are simulated. No real funds move.</Typography>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", bgcolor: "background.default" }}>
      <Box component="aside" sx={{ display: { xs: "none", md: "block" }, width: 252, flexShrink: 0, borderRight: 1, borderColor: "divider", bgcolor: "background.paper" }}>{sidebar}</Box>
      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)}>{sidebar}</Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
        <Toolbar sx={{ px: { xs: 2, md: 4 }, borderBottom: 1, borderColor: "divider", bgcolor: "background.paper", justifyContent: "space-between" }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <IconButton onClick={() => setMobileOpen(true)} sx={{ display: { md: "none" } }}><MenuRoundedIcon /></IconButton>
            <Box><Typography variant="body2" color="text.secondary">Merchant workspace / Overview</Typography><Typography fontWeight={700}>Good evening, Developer</Typography></Box>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={1.5}><Chip label="DEVELOPMENT" size="small" variant="outlined" /><Avatar sx={{ width: 34, height: 34, bgcolor: "#D9E2FF", color: "#304675" }}>D</Avatar></Stack>
        </Toolbar>

        <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1440, mx: "auto" }}>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
            <Box><Typography variant="h4">Overview</Typography><Typography color="text.secondary" sx={{ mt: .5 }}>A clear view of your sandbox payment activity.</Typography></Box>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={createDemo}>Create test payment</Button>
          </Stack>

          {notice && <Alert severity={notice.includes("berhasil") ? "success" : "info"} sx={{ mb: 2, borderRadius: 3 }}>{notice}</Alert>}
          {loading && <LinearProgress sx={{ mb: 2, borderRadius: 2 }} />}

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", xl: "repeat(4, 1fr)" }, gap: 2, mb: 3 }}>
            {[
              { label: "Successful volume", value: money(total), icon: <AccountBalanceWalletRoundedIcon />, foot: "Captured in sandbox" },
              { label: "Transactions", value: String(transactions.length), icon: <ReceiptLongRoundedIcon />, foot: "All payment attempts" },
              { label: "Successful", value: String(successful), icon: <ArrowOutwardRoundedIcon />, foot: "Completed test payments" },
              { label: "Pending", value: String(pending), icon: <WebhookRoundedIcon />, foot: "Awaiting sandbox action" }
            ].map((m) => <Card key={m.label} variant="outlined"><CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="body2" color="text.secondary">{m.label}</Typography><Avatar sx={{ bgcolor: "#EEF1F9", color: "primary.main", width: 34, height: 34 }}>{m.icon}</Avatar></Stack>
              <Typography variant="h5" sx={{ mt: 2, mb: .5 }}>{m.value}</Typography><Typography variant="caption" color="text.secondary">{m.foot}</Typography>
            </CardContent></Card>)}
          </Box>

          <Card variant="outlined">
            <CardContent sx={{ p: 0 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2.5 }}>
                <Box><Typography variant="h6">Recent transactions</Typography><Typography variant="body2" color="text.secondary">Latest activity from your test environment</Typography></Box>
                <Button size="small" onClick={load}>Refresh</Button>
              </Stack>
              <Divider />
              {transactions.length === 0 ? <Box sx={{ p: 6, textAlign: "center" }}>
                <Avatar sx={{ mx: "auto", mb: 1.5, bgcolor: "#EEF1F9", color: "primary.main", width: 48, height: 48 }}><ReceiptLongRoundedIcon /></Avatar>
                <Typography fontWeight={650}>No transactions yet</Typography>
                <Typography variant="body2" color="text.secondary">Create a test payment to see it appear here.</Typography>
              </Box> : <Box sx={{ overflowX: "auto" }}><Table size="medium">
                <TableHead><TableRow><TableCell>Payment</TableCell><TableCell>Customer</TableCell><TableCell>Amount</TableCell><TableCell>Status</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
                <TableBody>{transactions.map(tx => <TableRow key={tx.id} hover>
                  <TableCell><Typography fontWeight={650} variant="body2">{tx.description}</Typography><Typography variant="caption" color="text.secondary">{tx.id}</Typography></TableCell>
                  <TableCell>{tx.customer}</TableCell><TableCell>{money(tx.amount)}</TableCell>
                  <TableCell><Chip size="small" label={tx.status} color={tx.status === "success" ? "success" : "warning"} /></TableCell>
                  <TableCell>{new Date(tx.createdAt).toLocaleString("id-ID")}</TableCell>
                </TableRow>)}</TableBody>
              </Table></Box>}
            </CardContent>
          </Card>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 3 }}>PAYNEX Sandbox · Demo data only · Not a live payment service</Typography>
        </Box>
      </Box>
    </Box>
  );
}
