const express = require("express");
const cors = require("cors");
const { medicines, pharmacies } = require("./data");

const app = express();
app.use(cors());
app.use(express.json());

// In-memory store for patient requests (works immediately without DB setup)
const requests = [];

// Levenshtein distance for typo-tolerant text matching
function levenshtein(a, b) {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  const dp = Array.from({ length: s1.length + 1 }, () =>
    Array(s2.length + 1).fill(0)
  );
  for (let i = 0; i <= s1.length; i++) dp[i][0] = i;
  for (let j = 0; j <= s2.length; j++) dp[0][j] = j;
  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[s1.length][s2.length];
}

// Haversine formula to calculate distance in km
function getDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

// Fuzzy search across generic names and brand names
function matchMedicines(query) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return medicines;

  return medicines
    .map((med) => {
      const candidates = [med.generic, ...med.brands];
      let bestScore = Infinity;
      let matchedTerm = med.generic;

      for (const term of candidates) {
        const t = term.toLowerCase();
        if (t.includes(q)) {
          const score = 0;
          if (score < bestScore) {
            bestScore = score;
            matchedTerm = term;
          }
        } else {
          const dist = levenshtein(q, t.split(" ")[0]);
          const maxAllowed = Math.max(2, Math.floor(q.length * 0.4));
          if (dist <= maxAllowed && dist < bestScore) {
            bestScore = dist;
            matchedTerm = term;
          }
        }
      }

      return { ...med, score: bestScore, matchedTerm };
    })
    .filter((m) => m.score !== Infinity)
    .sort((a, b) => a.score - b.score);
}

// 1. Search medicines (handles spelling mistakes & brand names)
app.get("/api/medicines", (req, res) => {
  const results = matchMedicines(req.query.q);
  res.json(results);
});

// 2. Get all seeded pharmacies
app.get("/api/pharmacies", (req, res) => {
  res.json(pharmacies);
});

// 3. Patient sends ONE request to the nearest pharmacies
app.post("/api/requests", (req, res) => {
  const { query, medicineId, userLat = 27.7052, userLng = 85.3137, patientNote = "" } = req.body;

  const med =
    medicines.find((m) => m.id === medicineId) ||
    matchMedicines(query)[0] ||
    null;

  if (!med && !query?.trim()) {
    return res.status(400).json({ error: "Please enter a medicine name." });
  }

  // Sort pharmacies by distance from the patient
  const nearest = pharmacies
    .map((p) => ({
      ...p,
      distanceKm: getDistanceKm(userLat, userLng, p.lat, p.lng)
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 15);

  const newRequest = {
    id: `req-${Date.now()}`,
    medicineName: med ? med.generic : query.trim(),
    matchedBrands: med ? med.brands : [],
    rawQuery: query || (med ? med.generic : ""),
    patientNote,
    createdAt: new Date().toISOString(),
    targets: nearest.map((p) => ({
      pharmacyId: p.id,
      pharmacyName: p.name,
      area: p.area,
      phone: p.phone,
      distanceKm: p.distanceKm,
      status: "pending", // "pending" | "yes" | "no"
      price: null,
      repliedAt: null
    }))
  };

  requests.unshift(newRequest);
  res.status(201).json(newRequest);
});

// 4. Get a specific request with all pharmacy replies
app.get("/api/requests/:id", (req, res) => {
  const found = requests.find((r) => r.id === req.params.id);
  if (!found) return res.status(404).json({ error: "Request not found" });
  res.json(found);
});

// 5. Get pending/all requests for a specific pharmacy
app.get("/api/pharmacy/:pharmacyId/requests", (req, res) => {
  const { pharmacyId } = req.params;
  const inbox = requests
    .map((r) => {
      const target = r.targets.find((t) => t.pharmacyId === pharmacyId);
      if (!target) return null;
      return {
        requestId: r.id,
        medicineName: r.medicineName,
        matchedBrands: r.matchedBrands,
        patientNote: r.patientNote,
        createdAt: r.createdAt,
        distanceKm: target.distanceKm,
        status: target.status,
        price: target.price,
        repliedAt: target.repliedAt
      };
    })
    .filter(Boolean);

  res.json(inbox);
});

// 6. One-tap reply from pharmacy ("yes" with price, or "no")
app.post("/api/requests/:requestId/reply", (req, res) => {
  const { requestId } = req.params;
  const { pharmacyId, status, price } = req.body;

  if (!["yes", "no"].includes(status)) {
    return res.status(400).json({ error: "Status must be 'yes' or 'no'." });
  }

  const found = requests.find((r) => r.id === requestId);
  if (!found) return res.status(404).json({ error: "Request not found" });

  const target = found.targets.find((t) => t.pharmacyId === pharmacyId);
  if (!target) return res.status(404).json({ error: "Pharmacy not part of this request" });

  target.status = status;
  target.price = status === "yes" ? Number(price) || null : null;
  target.repliedAt = new Date().toISOString();

  res.json({ ok: true, target });
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Medicine Finder backend running at http://localhost:${PORT}`);
});