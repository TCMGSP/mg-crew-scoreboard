import type { SalespersonId } from "./types";

export const JOB_AE_FIELD_ID = "22NqgDZrJwLt";
export const CUSTOMER_AE_FIELD_ID = "22Nu57hsFPyd";

export const SALESPEOPLE: Array<{
  id: SalespersonId;
  name: string;
  badge?: string;
  aliases: string[];
}> = [
  {
    id: "tommy",
    name: "Tommy Cassidy",
    aliases: ["tommy cassidy", "tommy"],
  },
  {
    id: "jason",
    name: "Jason Bennett",
    aliases: ["jason bennett", "jason"],
  },
  {
    id: "ryan",
    name: "Ryan McDowell",
    badge: "Part Time",
    aliases: ["ryan mcdowell", "ryan"],
  },
];

export function matchSalesperson(value: string | null | undefined): SalespersonId | null {
  if (!value) return null;
  const haystack = value.trim().toLowerCase();
  for (const person of SALESPEOPLE) {
    if (person.aliases.some((alias) => haystack === alias || haystack.includes(alias))) {
      return person.id;
    }
  }
  return null;
}
