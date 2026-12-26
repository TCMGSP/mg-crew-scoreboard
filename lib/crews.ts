import type { CrewId } from "./types";

export const ORG_ID = "22NqWdSrxmwG";
export const FOREMAN_FIELD_ID = "22PEDHDNuyJE";

export const INSTALL_TASK_TYPE_IDS = [
  "22NqWdTs3hQi",
  "22NtUPj6dSih",
  "22PbjyWR57Ju",
  "22Nu27qkKSXW",
] as const;

export const CREW_TASK_TYPE_IDS: Record<string, CrewId> = {
  "22NqWdTs3hQi": "martin",
  "22NtUPj6dSih": "temo",
  "22PbjyWR57Ju": "fernando",
};

export const EMPLOYEE_OUT_TASK_TYPE_ID = "22Nu27qkKSXW";
export const SUB_INSTALL_TASK_TYPE_ID = "22Nte9AtZAkp";
export const JOB_ISSUE_TASK_TYPE_ID = "22NrSSJgjDF8";

export const CREWS: Array<{
  id: CrewId;
  name: string;
  members: string;
  aliases: string[];
}> = [
  {
    id: "martin",
    name: "Martin's Crew",
    members: "Martin · Omar · Donie",
    aliases: [
      "martin",
      "popoca",
      "omar",
      "jaramillo",
      "donie",
      "donisio",
      "gomez",
    ],
  },
  {
    id: "temo",
    name: "Temo's Crew",
    members: "Temo · Chema · Sleep",
    aliases: [
      "temo",
      "mondragon",
      "chema",
      "jose romero",
      "zuniga",
      "sleep",
      "javier",
      "tovar",
    ],
  },
  {
    id: "fernando",
    name: "Fernando's Crew",
    members: "Fernando · Freddie · Kiba",
    aliases: [
      "fernando",
      "medina",
      "freddie",
      "sandoval",
      "kiba",
    ],
  },
];

export function isSubInstallTask(
  taskTypeId?: string | null,
  taskTypeName?: string | null,
): boolean {
  if (taskTypeId === SUB_INSTALL_TASK_TYPE_ID) return true;
  const name = taskTypeName ?? "";
  return name === "05: Install - Sub" || /install\s*-\s*sub/i.test(name);
}

export function crewById(id: CrewId) {
  return CREWS.find((crew) => crew.id === id)!;
}

export function matchCrewFromText(text: string | null | undefined): CrewId | null {
  if (!text) return null;
  const haystack = text.toLowerCase();
  for (const crew of CREWS) {
    if (crew.aliases.some((alias) => haystack.includes(alias))) {
      return crew.id;
    }
  }
  return null;
}

export function matchCrewFromNames(names: Array<string | null | undefined>): CrewId | null {
  const votes: Record<CrewId, number> = { martin: 0, temo: 0, fernando: 0 };
  for (const name of names) {
    const crew = matchCrewFromText(name);
    if (crew) votes[crew] += 1;
  }
  const ranked = (Object.entries(votes) as Array<[CrewId, number]>).sort(
    (a, b) => b[1] - a[1],
  );
  if (ranked[0][1] === 0) return null;
  if (ranked[1] && ranked[1][1] === ranked[0][1]) return null;
  return ranked[0][0];
}
