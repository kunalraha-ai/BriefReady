import { z } from 'zod'

const positive = z.int().positive()
const reqId = z.string().regex(/^REQ-\d{3,9}$/)
const matId = z.string().regex(/^MAT-\d{3,9}$/)
const nonblank = z
  .string()
  .max(16000)
  .refine((text) => !!text.trim(), 'Enter some text first.')
const name = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(/^[^\r\n]+$/)
export const createInput = z.strictObject({
  name: name(90),
  client: z
    .string()
    .trim()
    .max(80)
    .regex(/^[^\r\n]*$/)
    .default(''),
  brief: nonblank,
})
export const matchInput = z.strictObject({ revision: positive, text: nonblank })
export const requirement = z.strictObject({
  id: reqId,
  title: z.string().trim().min(1).max(1000),
  status: z.enum(['Confirmed', 'Unclear', 'Missing']),
  evidence: z.string().max(16000),
  question: z.string().trim().max(1000),
  answer: z.string().trim().max(16000).optional(),
})
const material = z.strictObject({
  id: matId,
  name: z.string().trim().min(1).max(300),
  status: z.enum(['Promised', 'Received', 'Reviewed', 'Missing']),
  note: z.string().trim().max(2000),
})
const email = {
  subject: z
    .string()
    .max(300)
    .regex(/^[^\r\n]*$/),
  body: z.string().max(60000),
  source: z.string().max(100).min(1),
}
const command = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('saveRequirement'), item: requirement }),
  z.strictObject({ type: z.literal('removeRequirement'), id: reqId }),
  z.strictObject({ type: z.literal('saveMaterial'), item: material }),
  z.strictObject({ type: z.literal('removeMaterial'), id: matId }),
  z.strictObject({ type: z.literal('approve'), version: positive, note: z.string().trim().max(4000) }),
  z.strictObject({ type: z.literal('draft'), ...email }),
  z.strictObject({ type: z.literal('archiveEmail'), ...email }),
  z.strictObject({ type: z.literal('regenerate') }),
  z.strictObject({
    type: z.literal('reply'),
    text: nonblank,
    matches: z.record(reqId, z.strictObject({ text: z.string().trim().max(16000), keepOpen: z.boolean() })),
  }),
  z.strictObject({ type: z.literal('download'), version: positive.optional() }),
])
export const changeInput = z.strictObject({ revision: positive, command })
export type Command = z.infer<typeof command>
export type NewBrief = z.infer<typeof createInput>
