import { ArcadeHeader } from "../arcade-brand";

export default function OrganizerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <><ArcadeHeader area="organizer" />{children}</>;
}
