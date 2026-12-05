import { z } from "zod";
import { FullDate } from "./fact.ts";

const s = z.string().min(1);

/** Public log of corrections to published data. */
export const Corrections = z
  .object({
    corrections: z.array(
      z.object({ date: FullDate, mp_id: s.optional(), file: s, change: s, reason: s }).strict(),
    ),
  })
  .strict();
