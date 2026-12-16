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
import { SmoothScroll } from "./SmoothScroll";
import { Work } from "./Work";
import { Shelf } from "./extras/Shelf";
import { ComponentsTeaser } from "./extras/ComponentsTeaser";
import { SponsorSection } from "./extras/SponsorStrip";
import { Testimonials } from "./extras/Testimonials";
import { NextUp, TalkNudge } from "./FlowLinks";

export function PublicSite({ content, previewBanner }: { content: PortfolioContent; previewBanner?: React.ReactNode }) {
  const show = content.site.show_assistant;
  // Sections 1-6 are fixed (testimonials always show: placeholders until real
  // ones are published); the optional ones number themselves in order
  let next = 7;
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
        {/* The order is the story: what he made, what people say about it,
            where he's been, what he uses, how often he ships, who he is */}
        <Work projects={content.projects} showAssistant={show} />
        <TalkNudge />
        <Testimonials items={content.testimonials} n={2} />
        <NextUp to="experience" label="Experience" />
        <ExperienceDial items={content.experiences} showAssistant={show} />
        <NextUp to="skills" label="Skills" />
        <Skills categories={content.skillCategories} showAssistant={show} />
        <NextUp to="github" label="GitHub" />
        <GitHubActivity showAssistant={show} />
        <NextUp to="about" label="About" />
        <About about={content.about} name={content.profile.name} showAssistant={show} nowPlaying={Boolean(content.site.show_now_playing)} />
        <NextUp to="contact" label="Say hello" />
        <Shelf items={content.shelf} n={nShelf} />
        <ComponentsTeaser n={nComponents} />
      </main>
      {/* Sponsor comes after Contact (inside its footer, before the planet),
          so it never stands between a visitor and getting in touch */}
      <Contact
        contact={content.contact}
        name={content.profile.name}
        footerNote={content.site.footer_note}
        showAssistant={show}
        afterContact={<SponsorSection sponsors={content.sponsors} support={content.support} n={nSponsor} />}
      />
      <CommandPalette email={content.contact.email} socials={content.contact.socials} />
      <MusicPlayer />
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
