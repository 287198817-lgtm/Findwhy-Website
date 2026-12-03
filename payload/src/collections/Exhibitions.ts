import type { CollectionConfig } from 'payload'

export const Exhibitions: CollectionConfig = {
  slug: 'exhibitions',
  labels: { singular: 'Exhibition', plural: 'Exhibitions' },
  access: {
    read: ({ req }) => req.user ? true : { draft: { equals: false } },
  },
  admin: {
    useAsTitle: 'title_en',
    defaultColumns: ['title_en', 'title_zh', 'year', 'order', 'draft'],
  },
  defaultSort: ['order', '-year', 'slug'],
  fields: [
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
        ? true
        : 'Use lowercase letters, numbers and single hyphens.',
    },
    { name: 'title_zh', type: 'text', required: true },
    { name: 'title_en', type: 'text', required: true },
    { name: 'description_zh', type: 'textarea' },
    { name: 'description_en', type: 'textarea' },
    { name: 'year', type: 'number', required: true, min: 1900, max: 9999,
      validate: (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 1900 && value <= 9999
        ? true
        : 'Enter a four-digit year of 1900 or later.',
    },
    { name: 'location_zh', type: 'text' },
    { name: 'location_en', type: 'text' },
    { name: 'images', type: 'upload', relationTo: 'images', hasMany: true },
    { name: 'videos', type: 'upload', relationTo: 'videos', hasMany: true },
    { name: 'order', type: 'number', index: true, admin: { description: 'Smaller numbers appear first.' } },
    { name: 'draft', type: 'checkbox', required: true, defaultValue: true,
      admin: { description: 'Clear Draft to publish the exhibition.' },
    },
  ],
}
