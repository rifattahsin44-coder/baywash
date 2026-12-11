// Service packages. All prices are SAMPLE prices. The owner will edit them later
// (in Phase 4 they move into the admin dashboard and database).
export type Service = {
  id: string;
  name: string;
  description: string;
  includes: string[];
  durationMinutes: number;
  priceAed: number;
  popular?: boolean;
};

export const services: Service[] = [
  {
    id: "basic",
    name: "Basic Wash",
    description: "A quick, waterless exterior clean that keeps your car looking fresh between deeper washes.",
    includes: ["Exterior hand wash", "Windows and mirrors", "Tyre and rim wipe", "Dashboard dusting"],
    durationMinutes: 30,
    priceAed: 35,
  },
  {
    id: "interior",
    name: "Interior Cleaning",
    description: "A thorough clean of everything inside, from carpets to cup holders.",
    includes: ["Full vacuum (seats, floor, boot)", "Dashboard and console wipe", "Door panels and trims", "Interior glass"],
    durationMinutes: 45,
    priceAed: 60,
  },
  {
    id: "premium",
    name: "Premium Wash",
    description: "Our complete inside-and-out service, finished with a protective wax coat.",
    includes: ["Everything in Basic Wash", "Everything in Interior Cleaning", "Hand wax and polish", "Tyre shine"],
    durationMinutes: 75,
    priceAed: 95,
    popular: true,
  },
];
