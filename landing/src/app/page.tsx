import type { Metadata } from 'next';
import { Nav } from '@/components/Nav';
import { LetterIntro } from '@/components/LetterIntro';
import { Hero } from '@/components/Hero';
import { TrustStrip } from '@/components/TrustStrip';
import { FeatureGrid } from '@/components/FeatureGrid';
import { Showcase } from '@/components/Showcase';
import { HowItWorks } from '@/components/HowItWorks';
import { ProviderLattice } from '@/components/ProviderLattice';
import { ComparisonTable } from '@/components/ComparisonTable';
import { FAQ } from '@/components/FAQ';
import { DownloadCTA } from '@/components/DownloadCTA';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Lucy — Local AI coding agent. Free & private.',
  description:
    'Lucy is a free, local-first desktop AI coding agent. She reads your repos, refactors codebases, writes tests, and pushes commits — powered by Qwen2.5-Coder on your machine. No subscription. No telemetry.',
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <>
      <Nav />
      <main>
        <LetterIntro />
        <Hero />
        <TrustStrip />
        <FeatureGrid />
        <Showcase />
        <HowItWorks />
        <ProviderLattice />
        <ComparisonTable />
        <FAQ />
        <DownloadCTA />
      </main>
      <Footer />
    </>
  );
}
