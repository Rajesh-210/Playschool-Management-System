export interface StandardOption {
  label: string;
  defaultAgeGroup: string;
  stage: "Pre-Primary" | "Primary (1st – 5th Std)" | "Middle & Senior (6th – 12th Std)";
}

export const STANDARD_CATALOG: StandardOption[] = [
  { label: "Playgroup", defaultAgeGroup: "1.8 – 2.5 yrs", stage: "Pre-Primary" },
  { label: "Nursery", defaultAgeGroup: "2.5 – 3.5 yrs", stage: "Pre-Primary" },
  { label: "LKG", defaultAgeGroup: "3.5 – 4.5 yrs", stage: "Pre-Primary" },
  { label: "UKG", defaultAgeGroup: "4.5 – 5.5 yrs", stage: "Pre-Primary" },
  { label: "1st Std", defaultAgeGroup: "5.5 – 6.5 yrs", stage: "Primary (1st – 5th Std)" },
  { label: "2nd Std", defaultAgeGroup: "6.5 – 7.5 yrs", stage: "Primary (1st – 5th Std)" },
  { label: "3rd Std", defaultAgeGroup: "7.5 – 8.5 yrs", stage: "Primary (1st – 5th Std)" },
  { label: "4th Std", defaultAgeGroup: "8.5 – 9.5 yrs", stage: "Primary (1st – 5th Std)" },
  { label: "5th Std", defaultAgeGroup: "9.5 – 10.5 yrs", stage: "Primary (1st – 5th Std)" },
  { label: "6th Std", defaultAgeGroup: "10.5 – 11.5 yrs", stage: "Middle & Senior (6th – 12th Std)" },
  { label: "7th Std", defaultAgeGroup: "11.5 – 12.5 yrs", stage: "Middle & Senior (6th – 12th Std)" },
  { label: "8th Std", defaultAgeGroup: "12.5 – 13.5 yrs", stage: "Middle & Senior (6th – 12th Std)" },
  { label: "9th Std", defaultAgeGroup: "13.5 – 14.5 yrs", stage: "Middle & Senior (6th – 12th Std)" },
  { label: "10th Std", defaultAgeGroup: "14.5 – 15.5 yrs", stage: "Middle & Senior (6th – 12th Std)" },
  { label: "11th Std", defaultAgeGroup: "15.5 – 16.5 yrs", stage: "Middle & Senior (6th – 12th Std)" },
  { label: "12th Std", defaultAgeGroup: "16.5 – 17.5 yrs", stage: "Middle & Senior (6th – 12th Std)" },
];

export const SCHOOL_INFO = {
  name: "Edu Vedha International Play School",
  shortName: "Edu Vedha",
  tagline: "Inspiring Minds, Shaping the Future",
  address: "Sama Nagar, Saheb Nagar, Kalan, Vanasthalipuram, Hyderabad-500070, Telangana",
  shortAddress: "Vanasthalipuram, Hyderabad - 500070",
  phones: ["9666464601", "9666464689"],
  instagramUrl: "https://www.instagram.com/edu_vedha/",
  instagramHandle: "@edu_vedha",
  justdialUrl:
    "https://www.justdial.com/Hyderabad/Edu-Vedha-International-Play-School-Vanasthalipuram/040PXX40-XX40-260508184104-N6P7_BZDET",
  rating: "4.8",
  programs: ["Playgroup", "Nursery", "LKG", "UKG", "1st – 5th Std"],
  programsSummary: "Playgroup – UKG · 1st – 5th Std (Scalable to 12th)",
  logoUrl: "/edu-vedha-logo.png",
};
