// Pharmacist-verified brand <-> generic mapping
// (Expandable as needed; never used to suggest replacements)
const medicines = [
  {
    id: "m1",
    generic: "Paracetamol 500mg",
    brands: ["Cetamol", "Niko", "Dolo 500", "Crocin", "Panadol"],
    category: "Fever / Pain"
  },
  {
    id: "m2",
    generic: "Amoxicillin 500mg",
    brands: ["Mox", "Novamox", "Amoxil", "Cipmox", "Himmox"],
    category: "Antibiotic"
  },
  {
    id: "m3",
    generic: "Azithromycin 500mg",
    brands: ["Azee", "Zithromax", "Azithral", "Aziwin"],
    category: "Antibiotic"
  },
  {
    id: "m4",
    generic: "Pantoprazole 40mg",
    brands: ["Pantop", "Pan 40", "Pantocid", "Panto"],
    category: "Gastric / Acidity"
  },
  {
    id: "m5",
    generic: "Metformin 500mg",
    brands: ["Glycomet", "Glucophage", "Bigomet", "Cetapin"],
    category: "Diabetes"
  },
  {
    id: "m6",
    generic: "Amlodipine 5mg",
    brands: ["Amlong", "Amlodac", "Stamlo", "Norvasc"],
    category: "Blood Pressure"
  },
  {
    id: "m7",
    generic: "Cetirizine 10mg",
    brands: ["Cetzine", "Okacet", "Zyrtec", "Alerid"],
    category: "Allergy"
  },
  {
    id: "m8",
    generic: "Ondansetron 4mg",
    brands: ["Emeset", "Vomikind", "Ondem", "Zofran"],
    category: "Nausea"
  },
  {
    id: "m9",
    generic: "Atorvastatin 10mg",
    brands: ["Atorva", "Lipitor", "Storvas", "Tonact"],
    category: "Cholesterol"
  },
  {
    id: "m10",
    generic: "Losartan 50mg",
    brands: ["Losar", "Repace", "Cozaar", "Tozaar"],
    category: "Blood Pressure"
  },
  {
    id: "m11",
    generic: "Imatinib 400mg",
    brands: ["Glivec", "Veenat", "Imatib"],
    category: "Oncology (Specialist)"
  },
  {
    id: "m12",
    generic: "Insulin Glargine 100 IU/mL",
    brands: ["Lantus", "Basalog", "Toujeo"],
    category: "Diabetes (Cold Chain)"
  }
];

// 15 seeded independent & hospital pharmacies around Bir Hospital, Kathmandu
const pharmacies = [
  { id: "p1", name: "Bir Hospital Pharmacy", area: "Mahaboudha", lat: 27.7052, lng: 85.3137, phone: "01-4221119" },
  { id: "p2", name: "New Road Care Pharmacy", area: "New Road", lat: 27.7031, lng: 85.3112, phone: "01-4240112" },
  { id: "p3", name: "Kantipath Medico", area: "Kantipath", lat: 27.7089, lng: 85.3145, phone: "01-4223344" },
  { id: "p4", name: "Putalisadak Health Mart", area: "Putalisadak", lat: 27.7024, lng: 85.3210, phone: "01-4432109" },
  { id: "p5", name: "Bagbazar Pharma", area: "Bagbazar", lat: 27.7066, lng: 85.3189, phone: "01-4245566" },
  { id: "p6", name: "Sundhara City Pharmacy", area: "Sundhara", lat: 27.7003, lng: 85.3115, phone: "01-4251122" },
  { id: "p7", name: "Jamal Drug House", area: "Jamal", lat: 27.7095, lng: 85.3156, phone: "01-4229988" },
  { id: "p8", name: "Ason Heritage Pharmacy", area: "Ason", lat: 27.7073, lng: 85.3111, phone: "01-4254433" },
  { id: "p9", name: "Dillibazar LifeCare", area: "Dillibazar", lat: 27.7058, lng: 85.3264, phone: "01-4412233" },
  { id: "p10", name: "Thamel Medical Hall", area: "Thamel", lat: 27.7154, lng: 85.3123, phone: "01-4419900" },
  { id: "p11", name: "Tripureshwor Pharma", area: "Tripureshwor", lat: 27.6948, lng: 85.3142, phone: "01-4267788" },
  { id: "p12", name: "Thapathali Meds", area: "Thapathali", lat: 27.6929, lng: 85.3198, phone: "01-4258899" },
  { id: "p13", name: "Lazimpat Pharmacy", area: "Lazimpat", lat: 27.7215, lng: 85.3192, phone: "01-4426655" },
  { id: "p14", name: "Kalimati Med Point", area: "Kalimati", lat: 27.6991, lng: 85.2974, phone: "01-4273322" },
  { id: "p15", name: "Baneswor Care Drugs", area: "New Baneshwor", lat: 27.6889, lng: 85.3356, phone: "01-4481122" }
];

module.exports = { medicines, pharmacies };