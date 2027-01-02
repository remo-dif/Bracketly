import { LandingPage, landingMetadata } from "@/app/welcome/landing-page";

export const metadata = landingMetadata("en");

export default function Page() {
  return <LandingPage locale="en" />;
}
