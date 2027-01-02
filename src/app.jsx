import React, { useEffect, useState } from "react";

const API = "http://localhost:5000/api";

function timeAgo(iso) {
  if (!iso) return "";
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.floor(diffMin / 60)}h ago`;
}

export default function App() {
  const [tab, setTab] = useState("user"); // user | map | pharmacy | whatsapp | admin
  const [query, setQuery] = useState("Amoxicillin 500mg");
  const [suggestions, setSuggestions] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [requests, setRequests] = useState([]);
  const [adminData, setAdminData] = useState(null);

  // Auth states
  const [currentUser, setCurrentUser] = useState(null);
  const [activePharmacy, setActivePharmacy] = useState(null);
  const [phEmail, setPhEmail] = useState("bir@medfinder.np");
  const [phPassword, setPhPassword] = useState("123");
  const [priceInputs, setPriceInputs] = useState({});

  // WhatsApp OTP states
  const [waPhone, setWaPhone] = useState("9841000001");
  const [waName, setWaName] = useState("Aarav Sharma");
  const [waOtp, setWaOtp] = useState("");
  const [waMessage, setWaMessage] = useState("");

  async function loadCoreData() {
    const [pRes, rRes, aRes] = await Promise.all([
      fetch(`${API}/pharmacies`),
      fetch(`${API}/requests`),
      fetch(`${API}/admin/overview`),
    ]);
    setPharmacies(await pRes.json());
    setRequests(await rRes.json());
    setAdminData(await aRes.json());
  }

  useEffect(() => {
    loadCoreData();
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const res = await fetch(`${API}/medicines/search?q=${encodeURIComponent(query)}`);
      setSuggestions(await res.json());
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  async function sendMedicineRequest() {
    if (!query.trim()) return;
    await fetch(`${API}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        medicineName: query.trim(),
        patientName: currentUser?.name || "Walk-in Patient",
        patientPhone: currentUser?.phone || "N/A",
      }),
    });
    await loadCoreData();
  }

  async function handlePharmacyLogin(e) {
    e.preventDefault();
    const res = await fetch(`${API}/auth/pharmacy-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: phEmail, password: phPassword }),
    });
    const data = await res.json();
    if (res.ok) setActivePharmacy(data.user);
    else alert(data.error);
  }

  async function respondToRequest(reqId, status) {
    if (!activePharmacy) return;
    const price = priceInputs[reqId] || 185;
    await fetch(`${API}/requests/${reqId}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pharmacyId: activePharmacy.id, status, price }),
    });
    await loadCoreData();
  }

  async function toggleOpenStatus(pharmacyId) {
    await fetch(`${API}/pharmacies/${pharmacyId}/status`, { method: "PATCH" });
    await loadCoreData();
  }

  async function toggleVerify(pharmacyId) {
    await fetch(`${API}/pharmacies/${pharmacyId}/verify`, { method: "PATCH" });
    await loadCoreData();
  }

  async function sendWhatsAppOtp() {
    const res = await fetch(`${API}/auth/whatsapp/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: waPhone }),
    });
    const data = await res.json();
    setWaMessage(data.message || data.error);
  }

  async function verifyWhatsAppOtp() {
    const res = await fetch(`${API}/auth/whatsapp/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: waPhone, otp: waOtp, name: waName }),
    });
    const data = await res.json();
    if (res.ok) {
      setCurrentUser(data.user);
      setWaMessage(`Logged in as ${data.user.name} (${data.user.phone})`);
      await loadCoreData();
    } else {
      setWaMessage(data.error);
    }
  }

  const latestRequest = requests[0];

  return (
    <div className="app-shell">
      <header className="header">
        <div className="brand">
          <h1>Medicine Finder</h1>
          <p>Ask nearby pharmacies in one request — Kathmandu</p>
        </div>
        <nav className="nav">
          <button className={tab === "user" ? "active" : ""} onClick={() => setTab("user")}>
            User Dashboard
          </button>
          <button className={tab === "map" ? "active" : ""} onClick={() => setTab("map")}>
            Nearby Map
          </button>
          <button className={tab === "pharmacy" ? "active" : ""} onClick={() => setTab("pharmacy")}>
            Pharmacy Portal
          </button>
          <button className={tab === "whatsapp" ? "active" : ""} onClick={() => setTab("whatsapp")}>
            WhatsApp Login
          </button>
          <button className={tab === "admin" ? "active" : ""} onClick={() => setTab("admin")}>
            Admin Dashboard
          </button>
        </nav>
      </header>

      <div className="safety-banner">
        <strong>Medical Safety Notice:</strong> This tool only checks stock availability and price. It never suggests replacement medicines — only a licensed pharmacist or doctor can.
      </div>

      {/* USER DASHBOARD */}
      {tab === "user" && (
        <>
          <div className="card">
            <h2>Search Prescribed Medicine</h2>
            <div className="search-row">
              <input
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type generic or brand name (typos supported)..."
              />
              <button className="btn btn-primary" onClick={sendMedicineRequest}>
                Send Request to Nearby Pharmacies
              </button>
            </div>
            <div className="pill-list">
              {suggestions.map((m) => (
                <button
                  key={m.id}
                  className="pill"
                  onClick={() => setQuery(m.genericName)}
                >
                  <strong>{m.genericName}</strong> ({m.brands.slice(0, 2).join(", ")})
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>{latestRequest ? latestRequest.medicineName : query}</h2>
            <p className="meta">
              {suggestions[0]
                ? `Known brands: ${suggestions[0].brands.join(", ")}`
                : "Live replies from nearby pharmacies sorted by distance"}
            </p>
            {pharmacies.map((p) => {
              const reply = latestRequest?.responses?.[p.id];
              return (
                <div className="pharmacy-row" key={p.id}>
                  <div>
                    <strong>{p.name}</strong> • {p.area} • {p.distanceKm} km away{" "}
                    <span className={`badge ${p.isOpen ? "badge-open" : "badge-closed"}`}>
                      {p.isOpen ? "Open" : "Closed"}
                    </span>{" "}
                    {p.verified && <span className="badge badge-verified">Verified</span>}
                    <div className="meta">Phone: {p.phone} • License: {p.licenseNo}</div>
                  </div>
                  <div>
                    {reply ? (
                      reply.status === "yes" ? (
                        <span className="badge badge-open">
                          Yes — NPR {reply.price} ({timeAgo(reply.updatedAt)})
                        </span>
                      ) : (
                        <span className="badge badge-closed">
                          No ({timeAgo(reply.updatedAt)})
                        </span>
                      )
                    ) : (
                      <span className="badge badge-pending">Waiting for reply</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* NEARBY MAP PAGE */}
      {tab === "map" && (
        <div className="card">
          <h2>Nearby Pharmacies Map (Kathmandu)</h2>
          <p className="meta" style={{ marginBottom: 14 }}>
            Showing distance in kilometers from Bir Hospital hub and live Open/Closed status.
          </p>
          <div className="map-grid">
            {pharmacies.map((p) => (
              <div className="stat-box" key={p.id}>
                <strong>{p.name}</strong>
                <div className="meta">
                  {p.area} • <strong>{p.distanceKm} km away</strong>
                </div>
                <div style={{ margin: "8px 0" }}>
                  <span className={`badge ${p.isOpen ? "badge-open" : "badge-closed"}`}>
                    {p.isOpen ? "Open Now" : "Closed"}
                  </span>{" "}
                  <span className={`badge ${p.verified ? "badge-verified" : "badge-pending"}`}>
                    {p.verified ? "Certificate Verified" : "Pending Verification"}
                  </span>
                </div>
                <div className="meta">
                  Coords: {p.lat}, {p.lng}
                </div>
                <a
                  className="btn btn-outline"
                  style={{ display: "inline-block", marginTop: 10, textDecoration: "none" }}
                  href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in Google Maps
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PHARMACY DASHBOARD & ONE-TAP YES/NO */}
      {tab === "pharmacy" && (
        <div className="card">
          {!activePharmacy ? (
            <form onSubmit={handlePharmacyLogin}>
              <h2>Pharmacy Holder Login</h2>
              <p className="meta" style={{ marginBottom: 12 }}>
                Demo login: <strong>bir@medfinder.np</strong> / password: <strong>123</strong>
              </p>
              <div className="search-row">
                <input value={phEmail} onChange={(e) => setPhEmail(e.target.value)} placeholder="Email" />
                <input type="password" value={phPassword} onChange={(e) => setPhPassword(e.target.value)} placeholder="Password" />
                <button className="btn btn-primary" type="submit">Login</button>
              </div>
            </form>
          ) : (
            <>
              <div className="header">
                <div>
                  <h2>{activePharmacy.name} — One-Tap Reply Panel</h2>
                  <p className="meta">
                    Owner: {activePharmacy.ownerName} • {activePharmacy.licenseNo} • ID: {activePharmacy.nidOrCitizenship}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="btn btn-outline" onClick={() => toggleOpenStatus(activePharmacy.id)}>
                    Toggle Open/Closed
                  </button>
                  <button className="btn btn-outline" onClick={() => setActivePharmacy(null)}>
                    Logout
                  </button>
                </div>
              </div>

              {requests.map((r) => {
                const myReply = r.responses?.[activePharmacy.id];
                return (
                  <div className="pharmacy-row" key={r.id}>
                    <div>
                      <strong>{r.medicineName}</strong>
                      <div className="meta">
                        Patient: {r.patientName} ({r.patientPhone}) • {timeAgo(r.createdAt)}
                      </div>
                      {myReply && (
                        <div className="meta">
                          Your reply: <strong>{myReply.status.toUpperCase()}</strong>
                          {myReply.price ? ` — NPR ${myReply.price}` : ""}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        style={{ width: 95 }}
                        type="number"
                        placeholder="NPR Price"
                        value={priceInputs[r.id] ?? ""}
                        onChange={(e) => setPriceInputs({ ...priceInputs, [r.id]: e.target.value })}
                      />
                      <button className="btn btn-yes" onClick={() => respondToRequest(r.id, "yes")}>
                        Yes (Available)
                      </button>
                      <button className="btn btn-no" onClick={() => respondToRequest(r.id, "no")}>
                        No
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* WHATSAPP LOGIN & PAGE */}
      {tab === "whatsapp" && (
        <div className="card">
          <h2>WhatsApp Login & Direct Pharmacy Chat</h2>
          <p className="meta" style={{ marginBottom: 14 }}>
            Verify your WhatsApp number to send medicine requests as a real user.
          </p>
          <div className="search-row" style={{ marginBottom: 12 }}>
            <input value={waName} onChange={(e) => setWaName(e.target.value)} placeholder="Full Name" />
            <input value={waPhone} onChange={(e) => setWaPhone(e.target.value)} placeholder="WhatsApp Number" />
            <button className="btn btn-wa" onClick={sendWhatsAppOtp}>Send WhatsApp OTP</button>
          </div>
          <div className="search-row" style={{ marginBottom: 12 }}>
            <input value={waOtp} onChange={(e) => setWaOtp(e.target.value)} placeholder="Enter 4-digit OTP" />
            <button className="btn btn-primary" onClick={verifyWhatsAppOtp}>Verify & Login</button>
          </div>
          {waMessage && <p className="meta" style={{ color: "#0f766e", fontWeight: 600 }}>{waMessage}</p>}
        </div>
      )}

      {/* ADMIN DASHBOARD */}
      {tab === "admin" && adminData && (
        <>
          <div className="grid-stats">
            <div className="stat-box">
              <div className="meta">Total Pharmacies</div>
              <div className="num">{adminData.totalPharmacies}</div>
            </div>
            <div className="stat-box">
              <div className="meta">Verified Licenses</div>
              <div className="num">{adminData.verifiedPharmacies}</div>
            </div>
            <div className="stat-box">
              <div className="meta">Open Right Now</div>
              <div className="num">{adminData.openPharmacies}</div>
            </div>
            <div className="stat-box">
              <div className="meta">Registered Users</div>
              <div className="num">{adminData.totalUsers}</div>
            </div>
          </div>

          <div className="card table-wrap">
            <h2>Certificate & NID / Citizenship Verification</h2>
            <table>
              <thead>
                <tr>
                  <th>Pharmacy</th>
                  <th>Owner</th>
                  <th>DDA License</th>
                  <th>NID / Citizenship</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {adminData.pharmacies.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong><div className="meta">{p.area}</div></td>
                    <td>{p.ownerName}</td>
                    <td>{p.licenseNo}</td>
                    <td>{p.nidOrCitizenship}</td>
                    <td>
                      <span className={`badge ${p.verified ? "badge-verified" : "badge-pending"}`}>
                        {p.verified ? "Verified" : "Pending"}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-outline" onClick={() => toggleVerify(p.id)}>
                        {p.verified ? "Revoke" : "Approve"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}