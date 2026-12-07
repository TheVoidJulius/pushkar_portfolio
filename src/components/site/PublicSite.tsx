"use client";

import { MotionConfig } from "motion/react";
import type { PortfolioContent } from "@/lib/types";
import { AssistantDock } from "../momo/AssistantDock";
import { AssistantProvider } from "../momo/AssistantProvider";
import { MikuroLife } from "../momo/MikuroLife";
import { MomoFlight } from "../momo/MomoFlight";
import { Secrets } from "./secrets/Secrets";
import { MusicPlayer } from "../music/MusicPlayer";
import { About } from "./About";
import { BottomChips, TopNav } from "./Chrome";
import { CinematicIntro } from "./CinematicIntro";
import { CommandPalette } from "./CommandPalette";
import { Contact } from "./Contact";
import { ExperienceDial } from "./ExperienceDial";
import { FestiveQuip } from "./FestiveQuip";
import { GitHubActivity } from "./GitHubActivity";
import { Hero } from "./Hero";
import { SectionRail } from "./SectionRail";
import { Skills } from "./Skills";
import { VisitorCats } from "./social/VisitorCats";
import { SmoothScroll } from "./SmoothScroll";
import { Work } from "./Work";
import { Shelf } from "./extras/Shelf";
import { ComponentLibrary } from "./extras/ComponentLibrary";
import { SponsorSection } from "./extras/SponsorStrip";
import { Testimonials } from "./extras/Testimonials";

export function PublicSite({ content, origin, previewBanner }: { content: PortfolioContent; origin: string; previewBanner?: React.ReactNode }) {
  const show = content.site.show_assistant;
  // Sections 1-5 are fixed; the optional ones number themselves in order
  let next = 6;
  const nTestimonials = next++; // placeholders show until real ones are published
  const nShelf = content.shelf.length ? next++ : 0;
  const nComponents = next++;
  const nSponsor = next;
  return (
    <AssistantProvider content={content}>
      {/* Reduced motion is handled here, so server and client render identically */}
      <MotionConfig reducedMotion="user">
      <CinematicIntro />
      <SmoothScroll />
      {previewBanner}
      <TopNav showAssistant={show} />
      <SectionRail />
      <main>
        <Hero profile={content.profile} showAssistant={show} />
        <Work projects={content.projects} showAssistant={show} />
        <Skills categories={content.skillCategories} showAssistant={show} />
        <ExperienceDial items={content.experiences} showAssistant={show} />
        <GitHubActivity showAssistant={show} />
        <About about={content.about} name={content.profile.name} showAssistant={show} />
        <Testimonials items={content.testimonials} n={nTestimonials} />
        <Shelf items={content.shelf} n={nShelf} />
        <ComponentLibrary origin={origin} n={nComponents} />
        <SponsorSection sponsors={content.sponsors} support={content.support} n={nSponsor} />
      </main>
      <Contact contact={content.contact} name={content.profile.name} footerNote={content.site.footer_note} showAssistant={show} />
      <CommandPalette email={content.contact.email} socials={content.contact.socials} />
      <MusicPlayer />
      <VisitorCats />
      {show && <FestiveQuip />}
      {show && (
        <>
          <BottomChips />
          <AssistantDock />
          <MomoFlight />
          <MikuroLife />
          <Secrets />
        </>
      )}
      </MotionConfig>
    </AssistantProvider>
  );
}
