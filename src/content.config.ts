import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { groupNames, sectionIds } from './data/docs';

const docs = defineCollection({
  loader: glob({
    base: './src/docs',
    pattern: '*/pages/**/*.mdx',
    // latest/guides/first-plan: the version's folder, then the page's address.
    generateId: ({ entry }) => entry.replace('/pages/', '/').replace(/\.mdx$/, ''),
  }),
  schema: z
    .object({
      title: z.string(),
      /** The sentence under the title, and the page's description. */
      description: z.string(),
      /** The short line beside the title on the documentation index. */
      summary: z.string(),
      section: z.enum(sectionIds),
      group: z.string(),
      order: z.number(),
      /** Set the title and the menu entry in the code typeface. */
      mono: z.boolean().default(false),
      /** A finding's code and family. */
      finding: z.object({ code: z.string(), family: z.string(), familyName: z.string() }).optional(),
      facts: z.array(z.object({ label: z.string(), value: z.string(), mono: z.boolean().default(false) })),
      picture: z.object({ src: z.string(), size: z.enum(['small', 'large']) }).optional(),
    })
    .refine((page) => groupNames(page.section).includes(page.group), {
      message: 'The group is not one of the section’s groups in src/data/docs.ts',
    }),
});

export const collections = { docs };
