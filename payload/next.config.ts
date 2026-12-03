import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import path from 'path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    '/*': ['./node_modules/ffmpeg-static/ffmpeg'],
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/images/file/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default async function config(phase: string) {
  if (
    phase === PHASE_PRODUCTION_BUILD &&
    process.env.VERCEL_ENV === 'preview' &&
    process.env.VERCEL_GIT_COMMIT_REF === 'feature/exhibitions'
  ) {
    const expectedHost = 'ep-square-bread-au3owuxk-pooler.c-10.us-east-1.aws.neon.tech'
    let databaseUrl: URL
    try {
      databaseUrl = new URL(process.env.DATABASE_URL ?? '')
    } catch {
      throw new Error('Preview database verification failed: invalid or missing URL.')
    }

    if (
      !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
      databaseUrl.hostname !== expectedHost ||
      databaseUrl.pathname !== '/neondb' ||
      [...databaseUrl.searchParams.keys()].some((key) => !['sslmode', 'channel_binding'].includes(key))
    ) {
      throw new Error('Preview database verification failed: unexpected connection target.')
    }

    const migrationName = '20261203_100000_exhibitions'
    const source = readFileSync(path.join(dirname, 'src/migrations', migrationName + '.ts'), 'utf8')
    const statement = source.match(/export async function up[^]*?await db\.execute\(sql`([^`]+)`\)/)?.[1]
    if (!statement) throw new Error('Preview migration stopped: missing Exhibitions SQL.')

    const require = createRequire(import.meta.url)
    const { Client } = createRequire(require.resolve('@payloadcms/db-postgres'))('pg')
    const client = new Client({
      connectionString: databaseUrl.href,
      connectionTimeoutMillis: 10000,
      statement_timeout: 20000,
    })

    let stage = 'connect'
    try {
      await client.connect()
      stage = 'verify database'
      const identity = await client.query('SELECT current_database() AS name')
      if (identity.rows[0]?.name !== 'neondb') throw new Error('Database mismatch')
      console.info(`Preview migration connection verified: ${expectedHost} / neondb`)

      stage = 'check migration ledger'
      await client.query('BEGIN')
      await client.query('SET LOCAL search_path TO public')
      await client.query('SELECT pg_advisory_xact_lock(20261203, 100000)')
      const ledger = await client.query(
        'SELECT name FROM public.payload_migrations WHERE name = $1',
        [migrationName],
      )
      const schema = await client.query(`SELECT
        to_regclass('public.exhibitions') IS NOT NULL AS exhibitions,
        to_regclass('public.exhibitions_rels') IS NOT NULL AS relations,
        EXISTS (SELECT FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'payload_locked_documents_rels'
          AND column_name = 'exhibitions_id') AS locking
      `)
      const { exhibitions, relations, locking } = schema.rows[0]
      if (ledger.rowCount === 1 && exhibitions && relations && locking) {
        await client.query('COMMIT')
        console.info('Preview Exhibitions migration already applied.')
      } else {
        if (ledger.rowCount !== 0 || exhibitions || relations || locking) {
          throw new Error('Inconsistent migration state')
        }
        stage = 'apply Exhibitions migration'
        await client.query(statement)
        await client.query(
          'INSERT INTO public.payload_migrations (name, batch) SELECT $1, GREATEST(COALESCE(MAX(batch), 0), 0) + 1 FROM public.payload_migrations',
          [migrationName],
        )
        await client.query('COMMIT')
        console.info('Preview Exhibitions migration committed.')
      }
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      const code = (error as { code?: unknown })?.code
      const state = typeof code === 'string' && /^[A-Z0-9]{5}$/.test(code) ? ` (${code})` : ''
      throw new Error(`Preview migration stopped at ${stage}${state}.`)
    } finally {
      await client.end().catch(() => {})
    }
  }

  return withPayload(nextConfig, { devBundleServerPackages: false })
}
