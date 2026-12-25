import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import {
  MarketingFooter,
  MarketingHeader,
} from "@/components/marketing/marketing-shell";
import { SectionWave } from "@/components/marketing/section-wave";
import { Button } from "@/components/ui/button";
import { PLUS_PRICING } from "@/lib/billing/pricing";
import { homeCopy as copy } from "./home-copy";
import { SampleLesson } from "./sample-lesson";
import teachers from "../../../public/images/teachers-folding-paper.webp";

function JoinButton({ children }: { children: string }) {
  return (
    <Button size="lg" asChild className="rounded-full text-base">
      <Link href="/sign-up">{children}</Link>
    </Button>
  );
}

export function LandingPage() {
  return (
    <div className="bg-cream text-ink print:bg-white">
      <div className="contents print:hidden">
        <MarketingHeader />
      </div>
      <main className="overflow-clip">
        <section className="story-pair lg:grid-cols-[1fr_1.12fr] print:hidden">
          <div>
            <h1 className="font-serif text-[clamp(2rem,10.1vw,3.8rem)] leading-[1.04] tracking-[-.037em] text-balance lg:text-[clamp(3.5rem,5.25vw,4.7rem)]">
              {copy.title}{" "}
              <em className="text-rust relative inline-block">
                {copy.emphasis}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 340 16"
                  preserveAspectRatio="none"
                  className="fill-apricot absolute -bottom-[6%] left-0 h-[18%] w-full"
                >
                  <path d="M1 12 Q130 -7 339 7 Q345 12 330 11 Q156 7 6 16Z" />
                </svg>
              </em>
            </h1>
            <p className="my-6 leading-relaxed sm:text-lg">{copy.intro}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <JoinButton>{copy.join}</JoinButton>
              <a
                href="#sample"
                className="inline-flex min-h-11 items-center gap-1 text-sm font-bold hover:underline sm:text-base"
              >
                {copy.tryLesson}
                <ArrowDown size={16} />
              </a>
            </div>
          </div>
          <div className="story-photo bg-apricot relative mx-auto my-3 w-[94%] rotate-[1.5deg] rounded-[40%_14%_34%_12%] lg:w-full">
            <Image
              src={teachers}
              alt={copy.photoAlt}
              preload
              sizes="(min-width:1024px) 560px, (min-width:640px) 520px, 85vw"
              className="w-full -rotate-4 rounded-[34%_13%_32%_11%]"
            />
            <svg
              aria-hidden="true"
              className="text-terracotta absolute -top-[9%] -right-[6%] w-[16%] rotate-[10deg]"
              viewBox="0 0 100 95"
            >
              <path
                d="M12 43L19 6M39 54L74 17M53 80L92 68"
                fill="none"
                stroke="currentColor"
                strokeWidth="9"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </section>
        <SectionWave className="text-wine print:hidden" />
        <SampleLesson />
        <SectionWave className="bg-wine text-sage print:hidden" />
        <section className="bg-sage px-6 py-12 text-center lg:py-16 print:hidden">
          <p className="story-label">{copy.invitation}</p>
          <h2 className="story-heading">{copy.question}</h2>
          <p className="mx-auto my-6 max-w-[60ch] leading-relaxed sm:text-lg">
            {copy.closing}
          </p>
          <JoinButton>{copy.joinCommunity}</JoinButton>
          <p className="mt-5 text-sm">
            {copy.pricing(PLUS_PRICING.month.label, PLUS_PRICING.year.label)}{" "}
            <Link
              className="inline-flex min-h-11 items-center gap-1 font-bold hover:underline"
              href="/pricing"
            >
              {copy.compare}
              <ArrowRight size={15} />
            </Link>
          </p>
        </section>
      </main>
      <div className="print:hidden">
        <MarketingFooter />
      </div>
    </div>
  );
}
