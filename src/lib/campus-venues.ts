export type EventDay = "Friday" | "Saturday" | "Sunday";
export type DayFilter = "all" | EventDay;
export type VenueCategory = "carnival" | "hall" | "canteen" | "ground" | "registration";

export interface VenueScheduleItem {
  day: EventDay | "All Days";
  time: string;
  title: string;
  note?: string;
}

export interface CampusVenue {
  id: string;
  name: string;
  shortLabel: string;
  osmBuilding: string;
  lat: number;
  lng: number;
  category: VenueCategory;
  isCarnivalHub?: boolean;
  description: string;
  schedule: VenueScheduleItem[];
}

export const CAMPUS_CENTER = {
  lat: 9.992917,
  lng: 76.358883,
  zoom: 18,
} as const;

export const CAMPUS_VENUES: CampusVenue[] = [
  {
    id: "new-canteen",
    name: "New Canteen / SAC",
    shortLabel: "New Canteen · Stalls",
    osmBuilding: "Parking in front of Rajagiri College Canteen",
    lat: 9.992853,
    lng: 76.357906,
    category: "carnival",
    isCarnivalHub: true,
    description:
      "Unified hub for all AI Career Carnival stalls, late-night tech sessions, and workshops.",
    schedule: [
      {
        day: "Friday",
        time: "8:30 – 9:00 PM",
        title: "Networking & CEO Election",
      },
      {
        day: "Friday",
        time: "9:00 – 10:15 PM",
        title: "Workshop by Geevarghese",
      },
      {
        day: "Friday",
        time: "10:15 PM – 12:00 AM",
        title: "Interactive Session",
      },
      {
        day: "Friday",
        time: "11:00 PM – 1:30 AM",
        title: "Late-night Tech Event",
      },
      {
        day: "Saturday",
        time: "9:00 AM – 2:30 PM",
        title: "AI Career Carnival – Individual Challenges",
        note: "All stalls situated here",
      },
      {
        day: "Sunday",
        time: "6:45 – 8:30 AM",
        title: "AI Career Carnival – Final Session",
        note: "All stalls situated here",
      },
    ],
  },
  {
    id: "front-gallery-hall",
    name: "In front of Gallery Hall",
    shortLabel: "PG Block Entrance",
    osmBuilding: "In front of PG Block",
    lat: 9.99262,
    lng: 76.35832,
    category: "registration",
    description:
      "Check-in desk for participant registration on arrival and luggage collection on departure.",
    schedule: [
      {
        day: "Friday",
        time: "4:45 – 5:30 PM",
        title: "Participant Registration",
      },
      {
        day: "Sunday",
        time: "11:30 AM – 12:30 PM",
        title: "Luggage Collection & Departure",
      },
    ],
  },
  {
    id: "pg-block",
    name: "Gallery Hall & PG Quarters",
    shortLabel: "PG Block",
    osmBuilding: "PG Block",
    lat: 9.992455,
    lng: 76.358459,
    category: "hall",
    description:
      "Gallery Hall hosts the opening ceremony and briefing; PG Quarters provides overnight rest.",
    schedule: [
      {
        day: "Friday",
        time: "6:00 – 6:30 PM",
        title: "Welcome & Inauguration",
        note: "Gallery Hall",
      },
      {
        day: "Friday",
        time: "6:30 – 7:30 PM",
        title: "Event Orientation & Briefing",
        note: "Gallery Hall",
      },
      {
        day: "Friday",
        time: "1:30 AM onwards",
        title: "Overnight Rest & Freshen Up",
        note: "PG Quarters",
      },
      {
        day: "Saturday",
        time: "6:00 – 6:30 AM & 7:30 – 8:00 AM",
        title: "Freshen Up",
        note: "PG Quarters",
      },
      {
        day: "Saturday",
        time: "1:30 AM onwards",
        title: "Overnight Rest & Freshen Up",
        note: "PG Quarters",
      },
      {
        day: "Sunday",
        time: "6:00 – 6:45 AM",
        title: "Overnight Rest & Freshen Up",
        note: "PG Quarters",
      },
    ],
  },
  {
    id: "old-canteen",
    name: "Staff Canteen / Old Canteen",
    shortLabel: "Old Canteen",
    osmBuilding: "Rajagiri College Canteen",
    lat: 9.99251,
    lng: 76.357899,
    category: "canteen",
    description:
      "Main dining area for breakfast, lunch, dinner, and scheduled refreshment breaks.",
    schedule: [
      {
        day: "All Days",
        time: "Scheduled meal slots",
        title: "Breakfast, Lunch, Dinner & Refreshment Breaks",
      },
    ],
  },
  {
    id: "ke-block",
    name: "Conference Hall (KE 4th Floor)",
    shortLabel: "KE Block",
    osmBuilding: "KE Block · KE Lecture Hall (4th Floor)",
    lat: 9.992098,
    lng: 76.358755,
    category: "hall",
    description:
      "Hosts IBM Expert Session, AI Corporate Simulation, and the Saturday Talent Show.",
    schedule: [
      {
        day: "Saturday",
        time: "3:00 – 4:00 PM",
        title: "Expert Session 1 by IBM",
      },
      {
        day: "Saturday",
        time: "4:00 – 7:00 PM",
        title: "AI Corporate Simulation – Team Competition",
      },
      {
        day: "Saturday",
        time: "9:15 PM – 1:00 AM",
        title: "Talent Show & Interactive Night Session",
      },
    ],
  },
  {
    id: "main-block",
    name: "Conference Hall / Multimedia Hall",
    shortLabel: "Main Block",
    osmBuilding: "Main Block",
    lat: 9.993263,
    lng: 76.35833,
    category: "hall",
    description:
      "Main Block auditorium for Sunday's Adesso Expert Session and Closing Ceremony.",
    schedule: [
      {
        day: "Sunday",
        time: "9:00 – 10:00 AM",
        title: "Expert Session 2 by Adesso",
      },
      {
        day: "Sunday",
        time: "10:00 – 10:15 AM",
        title: "Buffer & Stage Setup",
      },
      {
        day: "Sunday",
        time: "10:15 – 11:30 AM",
        title: "Closing Ceremony & Prize Distribution",
      },
    ],
  },
  {
    id: "football-ground",
    name: "Football Ground",
    shortLabel: "Football Ground",
    osmBuilding: "Rajagiri Playground",
    lat: 9.99332,
    lng: 76.359942,
    category: "ground",
    description: "Outdoor sports field on the east side of campus.",
    schedule: [
      {
        day: "Saturday",
        time: "6:30 – 7:30 AM",
        title: "Morning Jog & Fitness Activities",
      },
    ],
  },
  {
    id: "chavara-hall-ground",
    name: "Ground near Chavara Hall",
    shortLabel: "Chavara Ground",
    osmBuilding: "Chavara Hall (Southwest)",
    lat: 9.992264,
    lng: 76.357575,
    category: "ground",
    description: "Open ground beside Chavara Hall for evening cultural gathering.",
    schedule: [
      {
        day: "Saturday",
        time: "8:15 – 9:00 PM",
        title: "Campfire & Malhar Performance",
      },
    ],
  },
];

export function venueMatchesDay(venue: CampusVenue, day: DayFilter): boolean {
  if (day === "all") return true;
  return venue.schedule.some((item) => item.day === day || item.day === "All Days");
}

export function getVenueScheduleForDay(
  venue: CampusVenue,
  day: DayFilter
): VenueScheduleItem[] {
  if (day === "all") return venue.schedule;
  return venue.schedule.filter((item) => item.day === day || item.day === "All Days");
}

export function getGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
