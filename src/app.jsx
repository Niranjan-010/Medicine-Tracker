import React, { useEffect, useState } from "react";

const API = "http://localhost:5001/api";

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function App() {
  const [view, setView] = useState("patient"); // "patient" | "pharmacy"

  // Patient state
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [selectedMed, setSelectedMed] = useState(null);
  const [activeRequest, setActiveRequest] = useState(null);
  const [error, setError] = useState("");

  // Pharmacy portal state
  const [pharmacies, setPharmacies] = useState([]);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState("p1");
  const [inbox, setInbox] = useState([]);
  const [priceMap, setPriceMap] = useState({});

  // Load pharmacies on mount
  useEffect(() => {
    fetch(`${API}/pharmacies`)
      .then((r) => r.json())
      .then(setPharmacies)
      .catch(() => {});
  }, []);

  // Fuzzy medicine search as user types
  useEffect(() => {
    const timer = setTimeout(() => {
      fetch(`${API}/medicines?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then(setSuggestions)
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  // Poll active patient request every 2 seconds for live replies
  useEffect(() => {
    if (!activeRequest?.id || view !== "patient") return;
    const interval = setInterval(() => {
      fetch(`${API}/requests/${activeRequest.id}`)
        .then((r) => r.json())
        .then(setActiveRequest)
        .catch(() => {});
    }, 2000);
    return () => clearInterval(interval);
  }, [activeRequest?.id, view]);

  // Load pharmacy inbox when in pharmacy view
  const loadInbox = () => {
    if (!selectedPharmacyId) return;
    fetch(`${API}/pharmacy/${selectedPharmacyId}/requests`)
      .then((r) => r.json())
      .then(setInbox)
      .catch(() => {});
  };

  useEffect(() => {
    if (view !== "pharmacy") return;
    loadInbox();
    const interval = setInterval(loadInbox, 2000);
    return () => clearInterval(interval);
  }, [view, selectedPharmacyId]);

  const sendRequest = async (e) => {
    e.preventDefault();
    setError("");
    if (!query.trim() && !selectedMed) {
      setError("Please type a medicine name.");
      return;
    }
    const res = await fetch(`${API}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: query || selectedMed?.generic,
        medicineId: selectedMed?.id,
        userLat: 27.7052, // Bir Hospital, Kathmandu default
        userLng: 85.3137
      })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not send request.");
      return;
    }
    setActiveRequest(data);
  };

  const handleReply = async (requestId, status) => {
    const price = status === "yes" ? priceMap[requestId] || 0 : null;
    await fetch(`${API}/requests/${requestId}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pharmacyId: selectedPharmacyId,
        status,
        price
      })
    });
    loadInbox();
  };

  const yesCount = activeRequest
    ? activeRequest.targets.filter((t) => t.status === "yes").length
    : 0;

  return (
    <div className="container">
      <header>
        <div>
          <h1>Medicine Finder</h1>
          <div className="muted">Ask nearby pharmacies in one request — Kathmandu</div>
        </div>
        <div className="tabs">
          <button
            className={`tab-btn ${view === "patient" ? "active" : ""}`}
            onClick={() => setView("patient")}
          >
            Patient Search
          </button>
          <button
            className={`tab-btn ${view === "pharmacy" ? "active" : ""}`}
            onClick={() => setView("pharmacy")}
          >
            Pharmacy One-Tap Reply
          </button>
        </div>
      </header>

      <div className="safety-banner">
        <strong>Medical Safety Notice:</strong> This tool only checks stock availability for the exact medicine you request. It <strong>never suggests replacement medicines</strong> — only a licensed pharmacist or doctor can.
      </div>

      {view === "patient" && (
        <>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Search Prescribed Medicine</h3>
            <form onSubmit={sendRequest} className="search-row">
              <input
                type="text"
                placeholder="Type brand or generic name (e.g. Cetamol, paracetmol, Azee)..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedMed(null);
                }}
              />
              <button type="submit" className="primary">
                Ask 15 Nearby Pharmacies
              </button>
            </form>
            {error && <p style={{ color: "var(--danger)", marginBottom: 0 }}>{error}</p>}

            {suggestions.length > 0 && (
              <div className="suggestions">
                {suggestions.slice(0, 6).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setSelectedMed(m);
                      setQuery(m.generic);
                    }}
                  >
                    <strong>{m.generic}</strong>{" "}
                    <span className="muted">({m.brands.slice(0, 2).join(", ")})</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeRequest && (
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{activeRequest.medicineName}</h3>
                  {activeRequest.matchedBrands?.length > 0 && (
                    <div className="muted">
                      Known brands: {activeRequest.matchedBrands.join(", ")}
                    </div>
                  )}
                </div>
                <span className="badge yes">{yesCount} Available</span>
              </div>

              <div style={{ marginTop: 14 }}>
                {activeRequest.targets.map((t) => (
                  <div key={t.pharmacyId} className="reply-item">
                    <div>
                      <strong>{t.pharmacyName}</strong>{" "}
                      <span className="muted">• {t.area} • {t.distanceKm} km away</span>
                      <div className="muted">Phone: {t.phone}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      {t.status === "yes" && (
                        <>
                          <span className="badge yes">
                            YES {t.price ? `• NPR ${t.price}` : ""}
                          </span>
                          <div className="muted">Replied {formatTime(t.repliedAt)}</div>
                        </>
                      )}
                      {t.status === "no" && (
                        <>
                          <span className="badge no">NO</span>
                          <div className="muted">Replied {formatTime(t.repliedAt)}</div>
                        </>
                      )}
                      {t.status === "pending" && (
                        <span className="badge pending">Waiting...</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {view === "pharmacy" && (
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
            <h3 style={{ margin: 0 }}>Pharmacy One-Tap Reply Portal</h3>
            <select
              value={selectedPharmacyId}
              onChange={(e) => setSelectedPharmacyId(e.target.value)}
              style={{ maxWidth: 300 }}
            >
              {pharmacies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.area})
                </option>
              ))}
            </select>
          </div>

          {inbox.length === 0 ? (
            <p className="muted">No patient requests yet. Switch to "Patient Search" and send a request to test.</p>
          ) : (
            inbox.map((item) => (
              <div key={item.requestId} className="reply-item">
                <div>
                  <strong>{item.medicineName}</strong>
                  <div className="muted">
                    {item.distanceKm} km away • Requested {formatTime(item.createdAt)}
                  </div>
                </div>

                <div className="pharmacy-actions">
                  {item.status === "pending" ? (
                    <>
                      <input
                        type="number"
                        placeholder="Price (NPR)"
                        className="price-input"
                        value={priceMap[item.requestId] || ""}
                        onChange={(e) =>
                          setPriceMap({ ...priceMap, [item.requestId]: e.target.value })
                        }
                      />
                      <button
                        className="yes-btn"
                        onClick={() => handleReply(item.requestId, "yes")}
                      >
                        Yes, In Stock
                      </button>
                      <button
                        className="no-btn"
                        onClick={() => handleReply(item.requestId, "no")}
                      >
                        No
                      </button>
                    </>
                  ) : (
                    <span className={`badge ${item.status}`}>
                      Replied: {item.status.toUpperCase()}
                      {item.price ? ` • NPR ${item.price}` : ""} ({formatTime(item.repliedAt)})
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}