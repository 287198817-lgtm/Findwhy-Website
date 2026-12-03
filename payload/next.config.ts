import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import path from 'path'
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

export default function config(phase: string) {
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

    console.info(`Preview database verification passed: ${expectedHost}`)
  }

  return withPayload(nextConfig, { devBundleServerPackages: false })
}
