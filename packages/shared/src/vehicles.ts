// Vehicle choices for the "Add a vehicle" flow: popular UAE makes and
// models with the size class that sets their price, paint colours and
// UAE number plates. Customers can still type a car that isn't listed.

export const vehicleSizes = ["sedan", "suv", "large_suv", "bike"] as const;
export type VehicleSize = (typeof vehicleSizes)[number];

type Model = readonly [name: string, size: VehicleSize];
export type Make = {
  make: string;
  popular?: boolean;
  models: readonly Model[];
};

const S = "sedan",
  M = "suv",
  L = "large_suv",
  B = "bike";

export const vehicleCatalog: readonly Make[] = [
  {
    make: "Toyota",
    popular: true,
    models: [
      ["Yaris", S],
      ["Corolla", S],
      ["Camry", S],
      ["Avalon", S],
      ["C-HR", M],
      ["Corolla Cross", M],
      ["RAV4", M],
      ["Highlander", L],
      ["Fortuner", L],
      ["Prado", L],
      ["Land Cruiser", L],
      ["Hilux", L],
      ["Sequoia", L],
    ],
  },
  {
    make: "Nissan",
    popular: true,
    models: [
      ["Sunny", S],
      ["Sentra", S],
      ["Altima", S],
      ["Maxima", S],
      ["Kicks", M],
      ["X-Trail", M],
      ["Pathfinder", L],
      ["Patrol", L],
      ["Navara", L],
    ],
  },
  {
    make: "Mercedes-Benz",
    popular: true,
    models: [
      ["A-Class", S],
      ["C-Class", S],
      ["E-Class", S],
      ["S-Class", S],
      ["CLA", S],
      ["CLE", S],
      ["AMG GT", S],
      ["GLA", M],
      ["GLB", M],
      ["GLC", M],
      ["GLE", L],
      ["GLS", L],
      ["G-Class", L],
      ["EQS", S],
      ["V-Class", L],
    ],
  },
  {
    make: "BMW",
    popular: true,
    models: [
      ["1 Series", S],
      ["2 Series", S],
      ["3 Series", S],
      ["4 Series", S],
      ["5 Series", S],
      ["7 Series", S],
      ["8 Series", S],
      ["i4", S],
      ["i7", S],
      ["X1", M],
      ["X2", M],
      ["X3", M],
      ["X4", M],
      ["X5", L],
      ["X6", L],
      ["X7", L],
      ["XM", L],
      ["iX", L],
    ],
  },
  {
    make: "Lexus",
    popular: true,
    models: [
      ["IS", S],
      ["ES", S],
      ["LS", S],
      ["UX", M],
      ["NX", M],
      ["RX", M],
      ["GX", L],
      ["LX", L],
    ],
  },
  {
    make: "Land Rover",
    popular: true,
    models: [
      ["Range Rover Evoque", M],
      ["Range Rover Velar", M],
      ["Discovery Sport", M],
      ["Range Rover Sport", L],
      ["Range Rover", L],
      ["Defender", L],
      ["Discovery", L],
    ],
  },
  {
    make: "Hyundai",
    popular: true,
    models: [
      ["Accent", S],
      ["Elantra", S],
      ["Sonata", S],
      ["Venue", M],
      ["Creta", M],
      ["Kona", M],
      ["Tucson", M],
      ["Santa Fe", L],
      ["Palisade", L],
    ],
  },
  {
    make: "Kia",
    popular: true,
    models: [
      ["Pegas", S],
      ["Rio", S],
      ["Cerato", S],
      ["K5", S],
      ["K8", S],
      ["Seltos", M],
      ["Sportage", M],
      ["Sorento", L],
      ["Telluride", L],
      ["Carnival", L],
    ],
  },
  {
    make: "Honda",
    models: [
      ["City", S],
      ["Civic", S],
      ["Accord", S],
      ["HR-V", M],
      ["CR-V", M],
      ["Pilot", L],
      ["Odyssey", L],
    ],
  },
  {
    make: "Mitsubishi",
    models: [
      ["Attrage", S],
      ["Lancer", S],
      ["ASX", M],
      ["Eclipse Cross", M],
      ["Outlander", M],
      ["Montero Sport", L],
      ["Pajero", L],
      ["L200", L],
    ],
  },
  {
    make: "Audi",
    models: [
      ["A3", S],
      ["A4", S],
      ["A5", S],
      ["A6", S],
      ["A7", S],
      ["A8", S],
      ["e-tron GT", S],
      ["Q2", M],
      ["Q3", M],
      ["Q5", M],
      ["Q7", L],
      ["Q8", L],
    ],
  },
  {
    make: "Porsche",
    models: [
      ["718 Cayman", S],
      ["911", S],
      ["Taycan", S],
      ["Panamera", S],
      ["Macan", M],
      ["Cayenne", L],
    ],
  },
  {
    make: "Tesla",
    models: [
      ["Model 3", S],
      ["Model S", S],
      ["Model Y", M],
      ["Model X", L],
      ["Cybertruck", L],
    ],
  },
  {
    make: "Ford",
    models: [
      ["Mustang", S],
      ["Territory", M],
      ["Edge", M],
      ["Bronco", L],
      ["Explorer", L],
      ["Expedition", L],
      ["Ranger", L],
      ["F-150", L],
    ],
  },
  {
    make: "Chevrolet",
    models: [
      ["Spark", S],
      ["Malibu", S],
      ["Camaro", S],
      ["Corvette", S],
      ["Groove", M],
      ["Captiva", M],
      ["Traverse", L],
      ["Tahoe", L],
      ["Suburban", L],
      ["Silverado", L],
    ],
  },
  {
    make: "GMC",
    models: [
      ["Terrain", M],
      ["Acadia", L],
      ["Yukon", L],
      ["Sierra", L],
    ],
  },
  {
    make: "Jeep",
    models: [
      ["Compass", M],
      ["Cherokee", M],
      ["Wrangler", L],
      ["Grand Cherokee", L],
      ["Gladiator", L],
    ],
  },
  {
    make: "Cadillac",
    models: [
      ["CT4", S],
      ["CT5", S],
      ["XT4", M],
      ["XT5", M],
      ["XT6", L],
      ["Escalade", L],
    ],
  },
  {
    make: "Dodge",
    models: [
      ["Charger", S],
      ["Challenger", S],
      ["Durango", L],
      ["RAM 1500", L],
    ],
  },
  {
    make: "Infiniti",
    models: [
      ["Q50", S],
      ["QX50", M],
      ["QX55", M],
      ["QX60", L],
      ["QX80", L],
    ],
  },
  {
    make: "Genesis",
    models: [
      ["G70", S],
      ["G80", S],
      ["G90", S],
      ["GV70", M],
      ["GV80", L],
    ],
  },
  {
    make: "Volkswagen",
    models: [
      ["Golf", S],
      ["Jetta", S],
      ["Passat", S],
      ["T-Roc", M],
      ["Tiguan", M],
      ["Teramont", L],
      ["Touareg", L],
    ],
  },
  {
    make: "Mazda",
    models: [
      ["Mazda 3", S],
      ["Mazda 6", S],
      ["CX-3", M],
      ["CX-30", M],
      ["CX-5", M],
      ["CX-60", M],
      ["CX-90", L],
    ],
  },
  {
    make: "MG",
    models: [
      ["MG5", S],
      ["MG GT", S],
      ["MG ZS", M],
      ["MG HS", M],
      ["MG RX5", M],
      ["MG RX8", L],
    ],
  },
  {
    make: "Geely",
    models: [
      ["Emgrand", S],
      ["Coolray", M],
      ["Tugella", M],
      ["Monjaro", L],
      ["Okavango", L],
    ],
  },
  {
    make: "Chery",
    models: [
      ["Arrizo 5", S],
      ["Arrizo 8", S],
      ["Tiggo 4", M],
      ["Tiggo 7", M],
      ["Tiggo 8", L],
    ],
  },
  {
    make: "Changan",
    models: [
      ["Alsvin", S],
      ["Eado", S],
      ["CS35", M],
      ["UNI-K", M],
      ["CS75", M],
      ["CS95", L],
    ],
  },
  {
    make: "Haval",
    models: [
      ["Jolion", M],
      ["H6", M],
      ["Dargo", M],
      ["H9", L],
    ],
  },
  {
    make: "Jetour",
    models: [
      ["Dashing", M],
      ["X70", M],
      ["T2", L],
      ["X90", L],
    ],
  },
  {
    make: "BYD",
    models: [
      ["Seal", S],
      ["Han", S],
      ["Atto 3", M],
      ["Song Plus", M],
      ["Tang", L],
    ],
  },
  {
    make: "Peugeot",
    models: [
      ["208", S],
      ["508", S],
      ["2008", M],
      ["3008", M],
      ["5008", L],
    ],
  },
  {
    make: "Renault",
    models: [
      ["Duster", M],
      ["Koleos", M],
    ],
  },
  {
    make: "Suzuki",
    models: [
      ["Swift", S],
      ["Dzire", S],
      ["Ciaz", S],
      ["Vitara", M],
      ["Jimny", M],
      ["Ertiga", M],
    ],
  },
  {
    make: "Subaru",
    models: [
      ["Impreza", S],
      ["WRX", S],
      ["XV", M],
      ["Forester", M],
      ["Outback", M],
    ],
  },
  {
    make: "Volvo",
    models: [
      ["S60", S],
      ["S90", S],
      ["XC40", M],
      ["XC60", M],
      ["XC90", L],
    ],
  },
  {
    make: "Mini",
    models: [
      ["Cooper", S],
      ["Countryman", M],
    ],
  },
  {
    make: "Maserati",
    models: [
      ["Ghibli", S],
      ["Quattroporte", S],
      ["Grecale", M],
      ["Levante", L],
    ],
  },
  {
    make: "Bentley",
    models: [
      ["Continental GT", S],
      ["Flying Spur", S],
      ["Bentayga", L],
    ],
  },
  {
    make: "Rolls-Royce",
    models: [
      ["Ghost", S],
      ["Phantom", S],
      ["Wraith", S],
      ["Spectre", S],
      ["Cullinan", L],
    ],
  },
  {
    make: "Lamborghini",
    models: [
      ["Huracán", S],
      ["Revuelto", S],
      ["Urus", L],
    ],
  },
  {
    make: "Ferrari",
    models: [
      ["Roma", S],
      ["296", S],
      ["F8", S],
      ["SF90", S],
      ["Purosangue", L],
    ],
  },
  {
    make: "Aston Martin",
    models: [
      ["Vantage", S],
      ["DB12", S],
      ["DBX", L],
    ],
  },
  {
    make: "Motorbike",
    models: [
      ["Scooter", B],
      ["Sport bike", B],
      ["Cruiser", B],
      ["Adventure bike", B],
    ],
  },
];

/** Case- and space-insensitive key for matching makes and models. */
const key = (text: string) => text.toLowerCase().replace(/[\s-]+/g, "");

export function findMake(make: string) {
  return vehicleCatalog.find((m) => key(m.make) === key(make));
}

/** The size class for a listed make and model, or null when it isn't listed. */
export function sizeFor(make: string, model: string): VehicleSize | null {
  const found = findMake(make)?.models.find(
    ([name]) => key(name) === key(model),
  );
  return found ? found[1] : null;
}

/** Makes matching a search, popular ones first, then A to Z. */
export function searchMakes(query: string) {
  const q = key(query);
  return vehicleCatalog
    .filter((m) => !q || key(m.make).includes(q))
    .slice()
    .sort(
      (a, b) =>
        Number(!!b.popular) - Number(!!a.popular) ||
        (a.make === "Motorbike" ? 1 : 0) - (b.make === "Motorbike" ? 1 : 0) ||
        a.make.localeCompare(b.make),
    );
}

/** Models of a make matching a search, in catalogue order. */
export function searchModels(make: string, query: string) {
  const q = key(query);
  return (findMake(make)?.models ?? []).filter(
    ([name]) => !q || key(name).includes(q),
  );
}

export const vehicleColours = [
  { id: "white", en: "White", ar: "أبيض", hex: "#FFFFFF" },
  { id: "pearl", en: "Pearl white", ar: "أبيض لؤلؤي", hex: "#F1EEE6" },
  { id: "silver", en: "Silver", ar: "فضي", hex: "#C4C9CE" },
  { id: "grey", en: "Grey", ar: "رمادي", hex: "#6E757C" },
  { id: "black", en: "Black", ar: "أسود", hex: "#141618" },
  { id: "blue", en: "Blue", ar: "أزرق", hex: "#1F4E8C" },
  { id: "red", en: "Red", ar: "أحمر", hex: "#A3202A" },
  { id: "beige", en: "Beige", ar: "بيج", hex: "#CDB892" },
  { id: "brown", en: "Brown", ar: "بني", hex: "#5C3D2B" },
  { id: "green", en: "Green", ar: "أخضر", hex: "#2F5B3A" },
  { id: "gold", en: "Gold", ar: "ذهبي", hex: "#B8954A" },
  { id: "orange", en: "Orange", ar: "برتقالي", hex: "#D9692A" },
] as const;

export const emirates = [
  { id: "DXB", en: "Dubai", ar: "دبي" },
  { id: "AUH", en: "Abu Dhabi", ar: "أبوظبي" },
  { id: "SHJ", en: "Sharjah", ar: "الشارقة" },
  { id: "AJM", en: "Ajman", ar: "عجمان" },
  { id: "UAQ", en: "Umm Al Quwain", ar: "أم القيوين" },
  { id: "RAK", en: "Ras Al Khaimah", ar: "رأس الخيمة" },
  { id: "FUJ", en: "Fujairah", ar: "الفجيرة" },
] as const;
export type Emirate = (typeof emirates)[number]["id"];

/**
 * Validates a UAE plate and returns it in one stored form,
 * "DXB A 12345", or null when the code or number is not valid.
 */
export function formatPlate(
  emirate: Emirate,
  code: string,
  number: string,
): string | null {
  const c = code.trim().toUpperCase();
  const n = number.trim();
  if (!/^[A-Z0-9]{0,2}$/.test(c) || !/^[0-9]{1,5}$/.test(n)) return null;
  return [emirate, c, n].filter(Boolean).join(" ");
}

/** Splits a stored plate back into its parts for display. */
export function parsePlate(plate: string) {
  const parts = plate.trim().split(/\s+/);
  const emirate = emirates.find((e) => e.id === parts[0]);
  if (!emirate) return { emirate: null, code: "", number: plate.trim() };
  const number = parts.length > 1 ? parts[parts.length - 1]! : "";
  const code = parts.length > 2 ? parts[1]! : "";
  return { emirate, code, number };
}
