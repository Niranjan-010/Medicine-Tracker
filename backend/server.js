import express from "express";
import cors from "cors";
import { medicines, pharmacies, users, requests, otpStore } from "./data.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 5000;

// Fuzzy text matcher for spelling mistakes & brand names
function matchScore(query, text) {
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (!q) return 0;
  if (t.includes(q)) return 1;
  let matches = 0;
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) {
      matches++;
      qi++;
    }
  }
  return matches / q.length;
}

// 1. Search medicines (handles brand names & typos)
app.get("/api/medicines/search", (req, res) => {
  const q = (req.query.q || "").trim();
  if (!q) return res.json(medicines);

  const scored = medicines
    .map((m) => {
      const genericScore = matchScore(q, m.genericName);
      const brandScore = Math.max(...m.brands.map((b) => matchScore(q, b)));
      return { ...m, score: Math.max(genericScore, brandScore) };
    })
    .filter((m) => m.score >= 0.65)
    .sort((a, b) => b.score - a.score);

  res.json(scored);
});

// 2. Get all pharmacies (sorted by distance)
app.get("/api/pharmacies", (req, res) => {
  const sorted = [...pharmacies].sort((a, b) => a.distanceKm - b.distanceKm);
  res.json(sorted);
});

// 3. Pharmacy login (email/password)
app.post("/api/auth/pharmacy-login", (req, res) => {
  const { email, password } = req.body;
  const pharmacy = pharmacies.find(
    (p) => p.email.toLowerCase() === String(email).toLowerCase() && p.password === password
  );
  if (!pharmacy) {
    return res.status(401).json({ error: "Invalid pharmacy email or password" });
  }
  res.json({ user: pharmacy, role: "pharmacy" });
});

// 4. WhatsApp OTP Login (send OTP)
app.post("/api/auth/whatsapp/send-otp", (req, res) => {
  const { phone } = req.body;
  if (!phone || phone.length < 7) {
    return res.status(400).json({ error: "Valid WhatsApp number required" });
  }
  const otp = String(Math.floor(1000 + Math.random() * 9000));
  otpStore[phone] = otp;
  res.json({
    message: `WhatsApp OTP sent to ${phone} (Demo OTP: ${otp})`,
    demoOtp: otp,
  });
});

// 5. WhatsApp OTP Login (verify OTP)
app.post("/api/auth/whatsapp/verify-otp", (req, res) => {
  const { phone, otp, name } = req.body;
  if (otpStore[phone] !== String(otp)) {
    return res.status(400).json({ error: "Invalid OTP code" });
  }
  delete otpStore[phone];

  let user = users.find((u) => u.phone === phone);
  if (!user) {
    user = {
      id: `usr-${Date.now()}`,
      name: name || "WhatsApp User",
      phone,
      role: "user",
      nidOrCitizenship: "Pending",
    };
    users.push(user);
  }
  res.json({ user, role: "user" });
});

// 6. Get all medicine requests
app.get("/api/requests", (req, res) => {
  res.json(requests);
});

// 7. Create a new medicine request (Patient -> Nearest pharmacies)
app.post("/api/requests", (req, res) => {
  const { medicineName, patientName, patientPhone } = req.body;
  if (!medicineName) return res.status(400).json({ error: "Medicine name required" });

  const newReq = {
    id: `req-${Date.now()}`,
    medicineName,
    patientName: patientName || "Guest Patient",
    patientPhone: patientPhone || "N/A",
    createdAt: new Date().toISOString(),
    responses: {},
  };
  requests.unshift(newReq);
  res.status(201).json(newReq);
});

// 8. One-tap Yes/No reply from pharmacy
app.post("/api/requests/:id/respond", (req, res) => {
  const { id } = req.params;
  const { pharmacyId, status, price } = req.body;
  const target = requests.find((r) => r.id === id);
  if (!target) return res.status(404).json({ error: "Request not found" });

  target.responses[pharmacyId] = {
    status, // "yes" | "no"
    price: status === "yes" ? Number(price) || 0 : null,
    updatedAt: new Date().toISOString(),
  };
  res.json(target);
});

// 9. Toggle pharmacy Open/Closed status
app.patch("/api/pharmacies/:id/status", (req, res) => {
  const p = pharmacies.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Pharmacy not found" });
  p.isOpen = !p.isOpen;
  res.json(p);
});

// 10. Admin verify pharmacy certificate / NID / citizenship
app.patch("/api/pharmacies/:id/verify", (req, res) => {
  const p = pharmacies.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Pharmacy not found" });
  p.verified = !p.verified;
  res.json(p);
});

// 11. Admin overview stats
app.get("/api/admin/overview", (req, res) => {
  res.json({
    totalPharmacies: pharmacies.length,
    verifiedPharmacies: pharmacies.filter((p) => p.verified).length,
    openPharmacies: pharmacies.filter((p) => p.isOpen).length,
    totalUsers: users.length,
    totalRequests: requests.length,
    users,
    pharmacies,
  });
});

app.listen(PORT, () => {
  console.log(`Medicine Finder API running on http://localhost:${PORT}`);
});