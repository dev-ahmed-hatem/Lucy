import type { Metadata } from 'next';

export const SITE = {
  name: 'Lucy',
  domain: 'https://lucy.ai',
  tagline: 'Local AI coding agent. Free, private, fast.',
  description:
    'Lucy is a local-first desktop AI coding agent. She reads your repos, refactors codebases, writes tests, and pushes commits — powered by Qwen2.5-Coder running locally via Ollama, with free-tier API providers as optional Power mode. Free forever. MIT-licensed.',
  ogImage: '/og-image.png',
  github: 'https://github.com/dev-ahmed-hatem/agent',
  download: {
    windows: '/downloads/Lucy Setup 0.0.1.exe',
    macos: '/downloads/Lucy-0.0.1.dmg',
    linux: '/downloads/Lucy-0.0.1.AppImage',
  },
};

export const defaultMetadata: Metadata = {
  metadataBase: new URL(SITE.domain),
  title: {
    default: `${SITE.name} — ${SITE.tagline}`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [
    'local AI coding agent',
    'desktop AI assistant',
    'free Claude Code alternative',
    'Qwen Coder',
    'OpenHands desktop',
    'Ollama coding agent',
    'private AI coding',
    'offline AI assistant',
    'local LLM coding',
  ],
  authors: [{ name: 'Lucy' }],
  creator: 'Lucy',
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    title: `${SITE.name} — ${SITE.tagline}`,
    description: SITE.description,
    url: SITE.domain,
    images: [{ url: SITE.ogImage, width: 1200, height: 630, alt: 'Lucy — local AI coding agent' }],
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE.name} — ${SITE.tagline}`,
    description: SITE.description,
    images: [SITE.ogImage],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: '/lucy-mark.svg',
    shortcut: '/lucy-mark.svg',
    apple: '/lucy-mark.svg',
  },
  category: 'technology',
};
