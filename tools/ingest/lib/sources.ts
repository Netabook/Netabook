import type { Src } from "./types.ts";

export const ECI_R32 = "https://www.eci.gov.in/eci-backend/public/all_files/GE-2024-statistical-report/32-Constituency-Data-Summery-Report.xls";
export const ECI_R33 = "https://www.eci.gov.in/eci-backend/public/all_files/GE-2024-statistical-report/33-Constituency-Wise-Detailed-Result.xls";
export const ECI_DELIM = "https://www.eci.gov.in/Documents/Delimitation/DelimitationofParliamentaryAssemblyConstituenciesOrder-2008(English).pdf";
export const DISHA_PDF = "https://disha.gov.in/disha/pdfs/chairperson_and_cochairperson_List.pdf";
export const SANSAD = "https://sansad.in";
export const MYNETA = "https://www.myneta.info";
export const PRS = "https://prsindia.org";
export const MPLADS_HOME = "https://mplads.mospi.gov.in/";

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;

export const eciR32 = (locator: string): Src => ({
  name: "ECI, General Election to Lok Sabha 2024, Statistical Report 32: Constituency Data Summary",
  url: ECI_R32,
  tier: 1,
  locator,
});
export const eciR33 = (locator: string): Src => ({
  name: "ECI, General Election to Lok Sabha 2024, Statistical Report 33: Constituency Wise Detailed Result",
  url: ECI_R33,
  tier: 1,
  locator,
});
export const eciDelim = (locator: string): Src => ({
  name: "ECI, Delimitation of Parliamentary and Assembly Constituencies Order, 2008",
  url: ECI_DELIM,
  tier: 1,
  locator,
});
export const sansadBio = (name: string, code: number, locator?: string): Src => ({
  name: `Sansad, Lok Sabha member biography (${name})`,
  url: `${SANSAD}/api_ls/member/${code}?locale=en`,
  tier: 1,
  locator,
});
export const sansadPositions = (name: string, code: number, locator?: string): Src => ({
  name: `Sansad, Lok Sabha member profile: positions held (${name})`,
  url: `${SANSAD}/api_ls/member/positionHeld?mpCode=${code}&locale=en`,
  tier: 1,
  locator,
});
export const prsTerm = (term: number, prsName: string, url: string, locator?: string): Src => ({
  name: `PRS Legislative Research, MP Track, ${ordinal(term)} Lok Sabha: ${prsName}`,
  url,
  tier: 2,
  locator,
});
export const mynetaDoc = (label: string, name: string, constituency: string, url: string, locator?: string): Src => ({
  name: `MyNeta (ADR), ${label} affidavit: ${name}, ${constituency}`,
  url,
  tier: 2,
  locator,
});
