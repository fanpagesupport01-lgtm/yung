import Link from "next/link";
import { LocalizedText } from "@/components/language-provider";
import { SiteText } from "@/components/site-text";

export type MembershipPlan = {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  duration_days: number;
  benefits: unknown;
};

export function membershipStyle(name: string, price: number, index = 0) {
  const normalized = name.trim().toLowerCase();
  if (normalized === "vip") return "vip";
  if (normalized === "gold") return "gold";
  if (normalized === "silver") return "silver";
  if (price === 0 || normalized === "free" || normalized === "fan") return "standard";
  const stableIndex = [...normalized].reduce((total, character) => total + character.charCodeAt(0), index) % 3;
  return `custom-${stableIndex}`;
}

export function membershipPalette(style: string) {
  const palettes: Record<string, { accent: string; background: string; glow: string; foreground: string }> = {
    vip: { accent: "#d7bc83", background: "#151512", glow: "#6d5734", foreground: "#f0eee6" },
    gold: { accent: "#e6bc62", background: "#17150f", glow: "#805b20", foreground: "#f0eee6" },
    silver: { accent: "#c5d5dc", background: "#171b1c", glow: "#58717a", foreground: "#f0eee6" },
    standard: { accent: "#9bd8c1", background: "#141a17", glow: "#3d725a", foreground: "#f0eee6" },
    "custom-0": { accent: "#9cd6e4", background: "#13191b", glow: "#3b7180", foreground: "#f0eee6" },
    "custom-1": { accent: "#d4a9d8", background: "#1a151b", glow: "#704477", foreground: "#f0eee6" },
    "custom-2": { accent: "#d6b98a", background: "#1b1813", glow: "#76603e", foreground: "#f0eee6" },
  };
  return palettes[style] ?? palettes.standard;
}

function planDetails(name: string, paid: boolean) {
  const normalized = name.trim().toLowerCase();
  if (normalized === "vip") return { eyebrow: "membershipVipEyebrow", label: "membershipVipLabel", symbol: "✹" };
  if (normalized === "gold") return { eyebrow: "membershipGoldEyebrow", label: "membershipGoldLabel", symbol: "✦" };
  if (normalized === "silver") return { eyebrow: "membershipSilverEyebrow", label: "membershipSilverLabel", symbol: "✧" };
  if (!paid || normalized === "free" || normalized === "fan") {
    return { eyebrow: "membershipComeEyebrow", label: "membershipCommunityLabel", symbol: "✳" };
  }
  return { eyebrow: "membershipMadeEyebrow", label: "membershipMemberAccess", symbol: "✧" };
}

function benefitsFor(plan: MembershipPlan) {
  return Array.isArray(plan.benefits)
    ? plan.benefits.filter((benefit): benefit is string => typeof benefit === "string" && benefit.trim().length > 0)
    : [];
}

export function MembershipPlanCard({
  plan,
  index,
  action = "explore",
  children,
}: {
  plan: MembershipPlan;
  index: number;
  action?: "explore" | "none";
  children?: React.ReactNode;
}) {
  const paid = Number(plan.price) > 0;
  const style = membershipStyle(plan.name, Number(plan.price), index);
  const details = planDetails(plan.name, paid);
  const benefits = benefitsFor(plan);
  const price = paid ? `${plan.currency} ${Number(plan.price).toFixed(2)}` : null;

  return (
    <article className={`membership-card membership-card-${style}`}>
      <div className="membership-card-halo" aria-hidden="true" />
      <div className="tier-top">
        <span><LocalizedText id={details.eyebrow}>{details.eyebrow}</LocalizedText></span>
        <span className="membership-level-tag"><LocalizedText id={paid ? "membershipPremiumTag" : "membershipStandardTag"}>{paid ? "PREMIUM" : "STANDARD"}</LocalizedText></span>
      </div>
      <div className="membership-card-emblem" aria-hidden="true">{details.symbol}</div>
      <div className="membership-card-title">
        <span className="membership-card-index"><SiteText value={`AFTERGLOW CLUB · ${String(index + 1).padStart(2, "0")}`} /></span>
        <h3>{plan.name}</h3>
        <span className="membership-card-subtitle"><LocalizedText id={details.label}>{details.label}</LocalizedText></span>
      </div>
      <div className="membership-card-price">
        <strong>{price ?? <LocalizedText id="membershipFreePrice">Free</LocalizedText>}</strong>
        <span>{paid ? <>{plan.duration_days} <LocalizedText id="membershipDays">days</LocalizedText></> : <LocalizedText id="membershipAlways">Always</LocalizedText>}</span>
      </div>
      <p className="membership-card-description">{plan.description || <LocalizedText id="membershipDescriptionFallback">A little closer to the music, at your own pace.</LocalizedText>}</p>
      <div className="membership-card-benefit-heading">
        <span><LocalizedText id="membershipIncludes">YOUR MEMBERSHIP INCLUDES</LocalizedText></span>
        <span>{String(benefits.length).padStart(2, "0")}</span>
      </div>
      <ul className="membership-card-benefits">
        {benefits.map((benefit, benefitIndex) => (
          <li key={`${plan.id}-${benefitIndex}`}><span aria-hidden="true">✳</span>{benefit}</li>
        ))}
        {benefits.length === 0 && <li><span aria-hidden="true">✳</span><LocalizedText id="membershipDefaultBenefit">Community updates and fan moments</LocalizedText></li>}
      </ul>
      {children}
      {action === "explore" && (
        <Link className="membership-card-action" href="/membership">
          <LocalizedText id="membershipExplorePlan">Explore</LocalizedText> {plan.name} <span aria-hidden="true">↗</span>
        </Link>
      )}
    </article>
  );
}
