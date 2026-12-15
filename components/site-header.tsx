"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LocalizedText, useLanguage } from "@/components/language-provider";
import { LanguageWidget } from "@/components/language-widget";
import { SiteWordmark } from "@/components/site-wordmark";

export function SiteHeader({
  isSignedIn = false,
  isAdmin = false,
  showSignOut = false,
  sticky = true,
  accountVariant = false,
}: {
  isSignedIn?: boolean;
  isAdmin?: boolean;
  showSignOut?: boolean;
  sticky?: boolean;
  accountVariant?: boolean;
}) {
  const pathname = usePathname();
  const { text, siteSettings } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  const headerClass = accountVariant
    ? `account-page-header${menuOpen ? " menu-open" : ""}`
    : `site-header${sticky ? " page-header" : ""}${menuOpen ? " menu-open" : ""}`;

  return (
    <header className={headerClass}>
      <Link className="wordmark" href="/" aria-label={`${siteSettings.artist_name} home`} onClick={() => setMenuOpen(false)}>
        <SiteWordmark />
      </Link>
      <nav
        id="site-navigation"
        className={`main-nav${menuOpen ? " is-open" : ""}`}
        aria-label="Main navigation"
        aria-hidden={!menuOpen}
        onClick={(event) => {
          if (event.target === event.currentTarget) setMenuOpen(false);
        }}
      >
        <Link href="/events" onClick={() => setMenuOpen(false)}><LocalizedText id="tour">Tour</LocalizedText></Link>
        <Link href="/membership" onClick={() => setMenuOpen(false)}><LocalizedText id="fanClub">Fan club</LocalizedText></Link>
        <Link href="/merch" onClick={() => setMenuOpen(false)}>Shop</Link>
        <Link href="/#about" onClick={() => setMenuOpen(false)}><LocalizedText id="about">About yung kai</LocalizedText></Link>
        <Link href={isSignedIn ? "/dashboard" : "/login"} onClick={() => setMenuOpen(false)}>
          <LocalizedText id={isSignedIn ? "dashboard" : "signIn"}>{isSignedIn ? "Dashboard" : "Sign in"}</LocalizedText>
        </Link>
        {isAdmin && <Link href="/admin" onClick={() => setMenuOpen(false)}><LocalizedText id="admin">Admin</LocalizedText></Link>}
      </nav>
      <LanguageWidget />
      {showSignOut ? (
        <form action="/auth/signout" method="post">
          <button className="header-join" type="submit"><LocalizedText id="signOut">Sign out</LocalizedText> <span aria-hidden="true">↗</span></button>
        </form>
      ) : (
        <Link className="header-join" href={isSignedIn ? "/dashboard" : "/login"}>
          <LocalizedText id={isSignedIn ? "myAccount" : "signIn"}>{isSignedIn ? "My account" : "Sign in"}</LocalizedText> <span aria-hidden="true">↗</span>
        </Link>
      )}
      <button
        className={`menu-toggle${menuOpen ? " is-open" : ""}`}
        type="button"
        aria-label={menuOpen ? text("closeMenu", "Close navigation menu") : text("openMenu", "Open navigation menu")}
        aria-controls="site-navigation"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="menu-toggle-orbit" aria-hidden="true" />
        <span className="menu-toggle-icon" aria-hidden="true"><i /><i /><i /></span>
        <span className="menu-toggle-label" aria-hidden="true">{menuOpen ? "Close" : "Menu"}</span>
      </button>
    </header>
  );
}
