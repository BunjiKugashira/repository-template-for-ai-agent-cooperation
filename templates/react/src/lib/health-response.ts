import { z } from "zod";

/** The successful response returned by the database health endpoint. */
export const healthResponseSchema = z.object({
  status: z.literal("ok"),
}).strict();
