// Homepage content kept as data so it is easy to edit without touching layout code.

export const steps = [
  { title: "Choose a package", text: "Pick the wash that suits your car and your schedule." },
  { title: "Tell us where you park", text: "Share your community, building and parking bay number." },
  { title: "Pick a time", text: "Select a day and a slot that works for you." },
  { title: "We wash it on site", text: "Our team arrives at your bay with everything needed." },
];

export const benefits = [
  { icon: "MapPin", title: "We come to your bay", text: "No driving, no queues. Your car is washed where it is parked." },
  { icon: "Clock", title: "Time slots you choose", text: "Book a window that fits around your day, including evenings." },
  { icon: "ShieldCheck", title: "Vetted, trained team", text: "Every worker is background-checked and trained on car care." },
  { icon: "Droplets", title: "Water-smart methods", text: "Low-water products that suit Dubai's community rules." },
  { icon: "Wallet", title: "Clear pricing in AED", text: "The price you see is the price you pay. Pay cash on service." },
  { icon: "BadgeCheck", title: "Photo proof of the job", text: "Before-and-after photos are planned for every wash." },
] as const;

// Sample coverage list. The owner replaces this with real communities.
export const communities = [
  "Dubai Marina", "Jumeirah Village Circle", "Dubai Hills Estate", "Arabian Ranches",
  "Business Bay", "Dubai Silicon Oasis", "Motor City", "Damac Hills",
];

// DEMO testimonials. They are placeholders, not real customers.
export const testimonials = [
  { quote: "I left my car in the bay and came back to it spotless. Easy to book and on time.", name: "Demo Customer A", place: "Sample community" },
  { quote: "The interior clean made a real difference. Very polite team.", name: "Demo Customer B", place: "Sample community" },
  { quote: "Booking from my phone took a minute. Much simpler than driving to a wash centre.", name: "Demo Customer C", place: "Sample community" },
];

export const faqs = [
  { q: "Do I need to be at home during the wash?", a: "No. As long as we can reach your parking bay, you do not need to be there. We will confirm the booking with you beforehand." },
  { q: "Do you need access to water or electricity?", a: "No. Our team brings its own equipment and uses low-water methods, so nothing is needed from you or the building." },
  { q: "How do I pay?", a: "At launch you pay cash on service. Online payment will be added later." },
  { q: "What if I need to cancel or reschedule?", a: "You will be able to cancel from your account. Cancellation rules (such as the notice period) will be confirmed by the business before launch." },
  { q: "Is my community covered?", a: "See the coverage list above. If your community is not listed yet, contact us and we will tell you when we can serve it." },
];
